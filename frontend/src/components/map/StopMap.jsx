import { useEffect, useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import mayuroPath from '../../data/mayuro.json'
import { PLACES, STOPS, arsLabel, getStop } from '../../data/stops'
import { useRoads } from '../../hooks/useTransit'
import { linkProps } from '../../lib/nav'
import RoadBadge from '../transit/RoadBadge'
import { ROAD_DIRECTIONS, mayuro, roadLevel } from '../transit/road'
import MapFrame from './MapFrame'
import { ROAD_COLOR, SUBWAY_BADGE } from './colors'
import { busIcon, el } from './kakao'
import { useKakaoMap, useOverlays, usePolylines } from './useKakaoMap'
import './map.css'

const DEFAULT_LEVEL = 4
// 이보다 멀리 보면 정류장끼리 겹쳐 장소 단위로 묶는다.
const PLACE_LEVEL = 6
// 길을 사이에 둔 두 정류장은 이름표를 서로 반대쪽에 둔다.
const LABEL_SIDE = { 25701: 'at-right', 25681: 'at-left', 25779: 'at-right', 25680: 'at-left', 25198: 'at-left', 25835: 'at-right', 'shuttle-campus': 'at-left', 'shuttle-campus2': 'at-right' }

function stopNode(stop, selected, onSelect) {
  const icon = el('i', '')
  if (stop.kind === 'subway') {
    for (const line of stop.lines) {
      const { text, color, ink } = SUBWAY_BADGE[line]
      const badge = el('em', '', text)
      badge.style.setProperty('--c', color)
      badge.style.setProperty('--f', ink)
      icon.append(badge)
    }
  } else {
    icon.append(busIcon())
  }
  const name = stop.kind === 'shuttle' ? `셔틀 ${stop.toward.split(',')[0]}` : stop.name.replace('한국공학대학교', '한국공학대').replace('한국공학대.', '')
  const label = el('span', '', el('b', '', name), arsLabel(stop.id) && el('small', '', stop.id))
  const node = el('button', `tj-mk is-${stop.kind} ${LABEL_SIDE[stop.id] ?? ''} ${selected ? 'is-on' : ''}`, icon, label)
  node.type = 'button'
  node.setAttribute('aria-label', `${stop.name} ${arsLabel(stop.id) ?? ''} ${stop.toward}`)
  node.setAttribute('aria-pressed', String(selected))
  node.onclick = () => onSelect(stop.id)
  return node
}

function placeNode(place, onPick) {
  const node = el('button', 'tj-place', place.name, el('em', '', String(place.stops.length)))
  node.type = 'button'
  node.onclick = onPick
  return node
}

const mapStops = Object.keys(STOPS).map(getStop).filter((s) => s.lat)

export default function StopMap({ selected, onSelect, className, children }) {
  const stop = getStop(selected)
  const api = useKakaoMap({ lat: stop.lat ?? 37.34098, lng: stop.lng ?? 126.73078, level: DEFAULT_LEVEL })
  // 이동이나 확대가 끝나면 훅이 다시 그리므로 level 은 늘 지금 값이다.
  const { maps, map } = api
  const { data: roads } = useRoads()
  const level = map ? map.getLevel() : DEFAULT_LEVEL

  useEffect(() => {
    if (!map || !stop.lat) return
    map.panTo(new maps.LatLng(stop.lat, stop.lng))
  }, [maps, map, stop.lat, stop.lng])

  const grouped = level >= PLACE_LEVEL
  const items = useMemo(() => {
    if (!map) return []
    if (!grouped) return mapStops.map((s) => ({ lat: s.lat, lng: s.lng, z: s.id === selected ? 5 : 2, node: stopNode(s, s.id === selected, onSelect) }))
    return PLACES.map((p) => ({ place: p, stops: p.stops.map(getStop).filter((s) => s.lat) }))
      .filter((p) => p.stops.length)
      .map(({ place, stops }) => {
        const lat = stops.reduce((n, s) => n + s.lat, 0) / stops.length
        const lng = stops.reduce((n, s) => n + s.lng, 0) / stops.length
        const pick = () => {
          map.setLevel(DEFAULT_LEVEL)
          onSelect(place.stops[0])
        }
        return { lat, lng, z: 3, node: placeNode(place, pick) }
      })
  }, [map, grouped, selected, onSelect])
  useOverlays(maps, map, items)

  const speeds = ROAD_DIRECTIONS.map((d) => mayuro(roads, d.value)?.speed ?? null)
  const [out, back] = speeds
  const lines = useMemo(
    () =>
      ROAD_DIRECTIONS.flatMap((d, i) => {
        const speed = i === 0 ? out : back
        if (speed == null) return []
        return mayuroPath[d.value].map((path) => ({ path, color: ROAD_COLOR[roadLevel(speed)], weight: 5, opacity: 0.85 }))
      }),
    [out, back],
  )
  usePolylines(maps, map, lines)

  return (
    <MapFrame api={api} label="정류장 지도" className={className}>
      {children}
      {out != null && back != null && (
        <a {...linkProps('/transit/road')} className="absolute left-3 top-[62px] z-10 flex h-10 items-center gap-2.5 rounded-lg bg-surface pl-3 pr-1.5 text-f13 text-ink-2 shadow-md">
          <b className="font-extrabold text-ink">마유로</b>
          {ROAD_DIRECTIONS.map((d, i) => (
            <span key={d.value} className="flex items-center gap-1.5">
              {d.short} <RoadBadge speed={speeds[i]} />
            </span>
          ))}
          <ChevronRight size={16} aria-hidden="true" />
        </a>
      )}
    </MapFrame>
  )
}
