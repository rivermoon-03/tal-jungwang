import { useEffect, useRef, useState } from 'react'
import { loadKakaoMaps } from './kakao'

/**
 * 지도 하나를 만들고 { maps, map, view, failed } 를 돌려준다.
 * view 는 이동이나 확대가 끝날 때마다 바뀐다. 이름표 배치처럼 화면 좌표가 필요한 계산이 이 값을 따른다.
 */
export function useKakaoMap({ lat, lng, level }) {
  const ref = useRef(null)
  const start = useRef({ lat, lng, level })
  const [state, setState] = useState({ maps: null, map: null, failed: false })
  const [view, setView] = useState(0)

  useEffect(() => {
    let alive = true
    let observer = null
    loadKakaoMaps()
      .then((maps) => {
        if (!alive || !ref.current) return
        const { lat: la, lng: ln, level: lv } = start.current
        const map = new maps.Map(ref.current, { center: new maps.LatLng(la, ln), level: lv })
        maps.event.addListener(map, 'idle', () => setView((v) => v + 1))
        // 시트를 펼치거나 창 크기가 바뀌면 보던 가운데를 유지한 채 다시 잰다.
        observer = new ResizeObserver(() => {
          const center = map.getCenter()
          map.relayout()
          map.setCenter(center)
        })
        observer.observe(ref.current)
        setState({ maps, map, failed: false })
      })
      .catch(() => alive && setState({ maps: null, map: null, failed: true }))
    return () => {
      alive = false
      observer?.disconnect()
    }
  }, [])

  return { ref, view, ...state }
}

/** 오버레이 목록을 지도에 올리고, 목록이 바뀌면 갈아 끼운다. items: [{ lat, lng, node, z }] */
export function useOverlays(maps, map, items) {
  useEffect(() => {
    if (!map) return undefined
    const overlays = items.map(
      ({ lat, lng, node, z = 1 }) => new maps.CustomOverlay({ map, position: new maps.LatLng(lat, lng), content: node, xAnchor: 0.5, yAnchor: 0.5, zIndex: z, clickable: true }),
    )
    return () => overlays.forEach((o) => o.setMap(null))
  }, [maps, map, items])
}

/** 선 목록. lines: [{ path: [[위도, 경도]], color, weight, opacity, z }] */
export function usePolylines(maps, map, lines) {
  useEffect(() => {
    if (!map) return undefined
    const drawn = lines.map(
      ({ path, color, weight, opacity = 1, z = 1 }) =>
        new maps.Polyline({ map, path: path.map(([la, ln]) => new maps.LatLng(la, ln)), strokeColor: color, strokeWeight: weight, strokeOpacity: opacity, strokeStyle: 'solid', zIndex: z }),
    )
    return () => drawn.forEach((l) => l.setMap(null))
  }, [maps, map, lines])
}
