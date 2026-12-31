import { useEffect, useRef, useState } from 'react'
import * as maplibre from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import useAppStore from '../../stores/useAppStore'

// 번들러가 worker 파일의 이름을 바꾸므로 주소를 직접 알려준다.
maplibre.setWorkerUrl(workerUrl)

// 키 없이 쓰는 지도다.
const STYLE = {
  light: 'https://tiles.openfreemap.org/styles/bright',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

// 원본 스타일은 로마자와 한글을 함께 적는다. 한글만 남긴다.
const KOREAN_NAME = ['coalesce', ['get', 'name:ko'], ['get', 'name']]

// 도로 번호, 자잘한 시설, 원본의 정류장 표시와 짙은 용도 구역 색은 우리 정류장을 가린다.
const NOISE = /shield|poi_transit|poi_r7|poi_r20|airport|landuse-(residential|suburb|commercial|industrial)/

function tidyStyle(map) {
  for (const layer of map.getStyle().layers) {
    if (NOISE.test(layer.id)) {
      map.setLayoutProperty(layer.id, 'visibility', 'none')
      continue
    }
    if (layer.type === 'symbol' && JSON.stringify(layer.layout?.['text-field'] ?? '').includes('name')) {
      map.setLayoutProperty(layer.id, 'text-field', KOREAN_NAME)
    }
  }
}

/**
 * 지도 하나를 만들고 { ref, map, view, styleKey, failed } 를 돌려준다.
 * view 는 이동이나 확대가 끝날 때마다, styleKey 는 바탕 지도가 새로 깔릴 때마다 바뀐다.
 */
export function useMap({ lat, lng, zoom }) {
  const dark = useAppStore((s) => s.darkMode)
  const ref = useRef(null)
  const start = useRef({ center: [lng, lat], zoom, style: STYLE[dark ? 'dark' : 'light'] })
  const [map, setMap] = useState(null)
  const [failed, setFailed] = useState(false)
  const [view, setView] = useState(0)
  const [styleKey, setStyleKey] = useState(0)

  useEffect(() => {
    let created
    try {
      created = new maplibre.Map({
        container: ref.current,
        ...start.current,
        minZoom: 8,
        maxZoom: 18,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        localIdeographFontFamily: "'TJ Sans', sans-serif",
      })
    } catch {
      // WebGL 을 못 쓰는 브라우저다.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true)
      return undefined
    }
    created.touchZoomRotate.disableRotation()
    created.on('style.load', () => {
      tidyStyle(created)

      setStyleKey((k) => k + 1)
      setFailed(false)
      setMap(created)
    })
    // 출처는 i 버튼으로 접어 둔다. 라이브러리가 첫 화면을 다 그린 뒤 펼치므로 그 다음에 접는다.
    created.once('idle', () => created.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    created.on('moveend', () => setView((v) => v + 1))
    created.on('resize', () => setView((v) => v + 1))
    // 타일 하나를 못 받는 것은 넘기고, 바탕 지도 자체를 못 받았을 때만 알린다.
    created.on('error', () => !created.isStyleLoaded() && !created.getStyle()?.layers?.length && setFailed(true))
    return () => {
      setMap(null)
      created.remove()
    }
  }, [])

  const styled = useRef(dark)
  useEffect(() => {
    if (!map || styled.current === dark) return
    styled.current = dark
    map.setStyle(STYLE[dark ? 'dark' : 'light'])
  }, [map, dark])

  return { ref, map, view, styleKey, failed }
}

/**
 * 마커 목록을 올리고, 목록이 바뀌면 갈아 끼운다. items: [{ key, lat, lng, node, z }]
 * 갈아 끼우면 키보드 포커스가 사라지므로 같은 key 의 새 마커로 옮긴다.
 */
export function useMarkers(map, items) {
  const focused = useRef(null)
  useEffect(() => {
    if (!map) return undefined
    const markers = items.map(({ key, lat, lng, node, z = 1 }) => {
      // 라이브러리가 마커 요소에 transform 을 쓰므로 우리 모양은 안쪽 요소에 둔다.
      const holder = document.createElement('div')
      holder.style.zIndex = z
      holder.append(node)
      const marker = new maplibre.Marker({ element: holder, anchor: 'center' }).setLngLat([lng, lat]).addTo(map)
      if (key != null && key === focused.current) node.focus({ preventScroll: true })
      return { key, node, marker }
    })
    focused.current = null
    return () => {
      focused.current = markers.find((m) => m.node.contains(document.activeElement))?.key ?? null
      markers.forEach((m) => m.marker.remove())
    }
  }, [map, items])
}

const ARROW = 'tj-arrow'

/** 오른쪽을 보는 흰 꺾쇠. 지도가 선의 진행 방향에 맞춰 돌린다. */
function addArrowImage(map) {
  if (map.hasImage(ARROW)) return
  const size = 32
  const ctx = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d')
  Object.assign(ctx, { strokeStyle: '#ffffff', lineWidth: 6, lineCap: 'round', lineJoin: 'round' })
  ctx.moveTo(11, 6)
  ctx.lineTo(21, 16)
  ctx.lineTo(11, 26)
  ctx.stroke()
  map.addImage(ARROW, ctx.getImageData(0, 0, size, size), { pixelRatio: 3 })
}

/** 선 목록. lines: [{ path: [[위도, 경도]], color, width, opacity, arrows }], 뒤에 있을수록 위에 그린다. arrows 면 path 순서대로 꺾쇠를 넣는다. */
export function useLines(map, styleKey, lines) {
  useEffect(() => {
    if (!map || !styleKey) return undefined
    const ids = lines.flatMap(({ path, color, width, opacity = 1, arrows }, i) => {
      const id = `tj-line-${i}`
      map.addSource(id, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: path.map(([la, ln]) => [ln, la]) } } })
      map.addLayer({ id, type: 'line', source: id, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': color, 'line-width': width, 'line-opacity': opacity } })
      if (!arrows) return [id]
      addArrowImage(map)
      const arrowId = `${id}-arrow`
      map.addLayer({ id: arrowId, type: 'symbol', source: id, layout: { 'symbol-placement': 'line', 'symbol-spacing': 48, 'icon-image': ARROW, 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-padding': 0 } })
      return [arrowId, id]
    })
    return () => {
      // 바탕 지도를 바꾸는 중이면 선은 이미 함께 지워졌다.
      if (!map.style) return
      for (const id of ids) {
        if (map.getLayer(id)) map.removeLayer(id)
        if (map.getSource(id)) map.removeSource(id)
      }
    }
  }, [map, styleKey, lines])
}

export const boundsOf = (points) => points.reduce((b, [la, ln]) => b.extend([ln, la]), new maplibre.LngLatBounds())
