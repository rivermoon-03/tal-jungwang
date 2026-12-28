import { useCallback, useEffect, useMemo, useRef } from 'react'
import { isPassing, seqRange } from '../transit/routeInfo'
import MapFrame from './MapFrame'
import { routeMapColor } from './colors'
import { busIcon, el } from './kakao'
import { placeLabels } from './labels'
import { useKakaoMap, useOverlays, usePolylines } from './useKakaoMap'
import './map.css'

const NEAR_LEVEL = 4
// 이보다 멀리 보면 점을 작게 그리고 반대 방향 정류장은 뺀다.
const FAR_LEVEL = 8

/**
 * 노선 하나를 노선 색 길, 모든 정류장, 운행 중인 버스로 보여준다.
 * focus 는 { seq, at } 이고 at 이 바뀔 때마다 그 정류장으로 옮긴다.
 */
export default function RouteMap({ routeNo, route, dir, seq, buses, focus, className }) {
  const color = routeMapColor(routeNo)
  const [, , lat, lng] = route.stops[(seq ?? 1) - 1]
  const api = useKakaoMap({ lat, lng, level: 7 })
  const { maps, map, view } = api

  const lines = useMemo(() => {
    const [a, b] = [route.path[dir], route.path[1 - dir]]
    return [
      { path: b, color, weight: 4, opacity: 0.35, z: 1 },
      { path: a, color: '#ffffff', weight: 9, opacity: 0.95, z: 2 },
      { path: a, color, weight: 6, opacity: 1, z: 3 },
    ]
  }, [route, dir, color])
  usePolylines(maps, map, lines)

  const fitAll = useCallback(() => {
    if (!map) return
    const bounds = new maps.LatLngBounds()
    route.stops.forEach((s) => bounds.extend(new maps.LatLng(s[2], s[3])))
    map.setBounds(bounds, 56, 40, 32, 40)
  }, [maps, map, route])

  const showStop = useCallback(
    (n) => {
      if (!map || !n) return
      const s = route.stops[n - 1]
      map.setLevel(Math.min(map.getLevel(), NEAR_LEVEL))
      map.setCenter(new maps.LatLng(s[2], s[3]))
    },
    [maps, map, route],
  )

  useEffect(fitAll, [fitAll])
  const moved = useRef(null)
  useEffect(() => {
    if (!focus || moved.current === focus.at) return
    moved.current = focus.at
    showStop(focus.seq)
  }, [focus, showStop])

  const items = useMemo(() => {
    if (!map) return []
    // view 는 이동과 확대가 끝났다는 신호다. 화면 좌표를 다시 재려고 의존성에 둔다.
    void view
    const level = map.getLevel()
    const far = level >= FAR_LEVEL
    const projection = map.getProjection()
    const [first, last] = seqRange(route, dir)
    const width = map.getNode().clientWidth
    const inDir = (n) => n >= first && n <= last
    const point = (n) => projection.containerPointFromCoords(new maps.LatLng(route.stops[n - 1][2], route.stops[n - 1][3]))

    const shown = route.stops.map((s, i) => ({ n: i + 1, name: s[0], lat: s[2], lng: s[3] })).filter((s) => !isPassing(s.name) && (inDir(s.n) || !far))
    const live = buses.filter((b) => b.seq >= 1 && b.seq <= route.stops.length && (inDir(b.seq) || !far))
    const blocked = live.map((b) => [point(b.seq).x - 16, point(b.seq).y, 90])
    if (seq) blocked.push([point(seq).x - 20, point(seq).y - 23, route.stops[seq - 1][0].length * 13 + 44])
    const terminals = [first, last]
    const order = [...shown.filter((s) => terminals.includes(s.n)), ...shown.filter((s) => inDir(s.n) && !terminals.includes(s.n))].filter((s) => s.n !== seq)
    const sides = placeLabels(order.map((s) => ({ key: s.n, x: point(s.n).x, y: point(s.n).y, text: s.name })), width, blocked)

    const withColor = (node) => {
      node.style.setProperty('--rc', color)
      return node
    }
    const dots = shown.map((s) => {
      const side = sides.get(s.n)
      const name = side && el('span', `tj-name ${side === 'left' ? 'is-left' : ''} ${terminals.includes(s.n) ? 'is-key' : ''}`, s.name)
      const node = withColor(el('button', `tj-dot ${far ? 'is-far' : ''} ${inDir(s.n) ? '' : 'is-off'}`, el('i', ''), name))
      node.type = 'button'
      node.setAttribute('aria-label', s.name)
      node.onclick = () => showStop(s.n)
      return { lat: s.lat, lng: s.lng, z: name ? 3 : 2, node }
    })
    const here = seq ? [{ lat: route.stops[seq - 1][2], lng: route.stops[seq - 1][3], z: 5, node: el('div', 'tj-here', withIcon(), el('span', 'tj-name is-key', route.stops[seq - 1][0])) }] : []
    const vehicles = live.map((b) => {
      const s = route.stops[b.seq - 1]
      const node = withColor(el('div', `tj-bus ${inDir(b.seq) ? '' : 'is-off'}`, withIcon(), b.plate && level < 11 && inDir(b.seq) ? el('b', '', b.plate) : null))
      return { lat: s[2], lng: s[3], z: 6, node }
    })
    return [...dots, ...here, ...vehicles]
  }, [maps, map, view, route, dir, seq, buses, color, showStop])
  useOverlays(maps, map, items)

  const button = 'h-10 rounded-full bg-surface px-3.5 text-f13 font-extrabold text-ink shadow-md'
  return (
    <MapFrame api={api} label={`${routeNo} 노선 지도`} className={className}>
      {map && (
        <div className="absolute left-3 top-3 z-10 flex gap-1.5">
          <button type="button" onClick={fitAll} className={button}>노선 전체</button>
          {seq && <button type="button" onClick={() => showStop(seq)} className={button}>타는 곳</button>}
        </div>
      )}
    </MapFrame>
  )
}

function withIcon() {
  const i = el('i', '')
  i.append(busIcon())
  return i
}
