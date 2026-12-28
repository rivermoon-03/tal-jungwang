import { departures, minutesLabel, serviceMinutes, stopsLabel } from './format'

// GBIS 의 긴 종점 이름을 사람들이 부르는 이름으로 줄인다.
const DEST_ALIAS = [
  [/^삼성서초역/, '강남역'],
  [/^배곧/, '배곧'],
  [/^사당역/, '사당역'],
  [/^구로디지털단지역/, '구로디지털단지역'],
  [/^석수역/, '석수역'],
  [/시흥터미널$/, '시흥터미널'],
  [/^시흥우체국/, '시흥우체국'],
  [/^MTV/, 'MTV'],
]

export function destLabel(name) {
  if (!name) return null
  const alias = DEST_ALIAS.find(([re]) => re.test(name))
  return alias ? alias[1] : name
}

export const CROWDED = ['', '여유', '보통', '혼잡', '매우 혼잡']

/** 지금부터 남은 출발 시각. 자정을 넘긴 막차까지 운행 순서대로 준다. */
export function upcoming(times, nowMin, limit = 2) {
  const { now } = departures(times, nowMin)
  return (times ?? [])
    .map((t) => ({ time: t, wait: serviceMinutes(t) - now }))
    .filter((t) => t.wait >= 0)
    .sort((a, b) => a.wait - b.wait)
    .slice(0, limit)
}

function liveRow(route, ageSec) {
  const buses = route.buses.map((b) => ({ ...b, seconds: Math.max(0, b.seconds - ageSec) })).sort((a, b) => a.seconds - b.seconds)
  const [cur, next] = buses
  return {
    kind: 'live',
    sortSec: cur.seconds,
    main: minutesLabel(cur.seconds),
    soon: cur.seconds < 240,
    next: next ? minutesLabel(next.seconds) : null,
    position: stopsLabel(cur.stops_away),
    crowded: cur.crowded,
    seats: cur.seats,
    buses,
  }
}

function timetableRow(times, nowMin) {
  const list = upcoming(times, nowMin)
  if (!list.length) return { kind: 'ended', sortSec: Infinity, main: '운행 종료', next: null }
  const [cur, next] = list
  return {
    kind: 'timetable',
    sortSec: cur.wait * 60,
    main: cur.wait === 0 ? '지금 출발' : cur.time,
    soon: cur.wait < 4,
    next: next?.time ?? '막차',
    wait: cur.wait,
  }
}

/**
 * 전광판 응답을 화면 줄로 바꾼다. 오는 차가 있으면 실시간, 없으면 이 정류장의 출발 시간표를 쓴다.
 * known 은 노선 화면이 있는 노선이다. 나머지는 others 로 나눈다.
 */
export function buildBoard(board, { nowMin, ageSec = 0, known, fallbackRoutes = [] }) {
  const timetable = new Map((board?.departures ?? []).map((d) => [d.route_no, d.times]))
  const realtime = board?.routes ?? []
  const seen = new Set(realtime.map((r) => r.route_no))
  const missing = [...new Set([...timetable.keys(), ...(board?.realtime_available === false || !board ? fallbackRoutes : [])])]
    .filter((no) => !seen.has(no))
    .map((no) => ({ route_no: no, destination: null, stop_seq: null, buses: [] }))

  const rows = [...realtime, ...missing].map((r) => ({
    key: `${r.route_no}:${r.stop_seq ?? ''}`,
    route: r.route_no,
    seq: r.stop_seq,
    dest: destLabel(r.destination),
    ...(r.buses.length
      ? liveRow(r, ageSec)
      : timetable.has(r.route_no)
        ? timetableRow(timetable.get(r.route_no), nowMin)
        : { kind: 'none', sortSec: Infinity, main: null, next: null }),
  }))
  rows.sort((a, b) => a.sortSec - b.sortSec)
  const isKnown = (r) => known.includes(r.route)
  return {
    rows: rows.filter((r) => isKnown(r) && r.kind !== 'none'),
    quiet: rows.filter((r) => isKnown(r) && r.kind === 'none'),
    others: rows.filter((r) => !isKnown(r) && r.kind === 'live'),
  }
}

/** 같은 시각 전후의 기록 중 가장 가까운 것. arrivals: [[HH:MM, 차량, 혼잡도]] */
export function nearestArrival(arrivals, hhmm, withinMin = 15) {
  const target = serviceMinutes(hhmm)
  let best = null
  for (const a of arrivals ?? []) {
    const gap = Math.abs(serviceMinutes(a[0]) - target)
    if (gap <= withinMin && (!best || gap < best.gap)) best = { gap, arrival: a }
  }
  return best?.arrival ?? null
}

const LEVELS = [[0.05, '여유'], [0.15, '보통'], [0.35, '붐빔']]
/** 붐빈 버스의 비율 → 라벨. docs/decisions/0005 의 표와 같다. */
export function ratioLabel(ratio) {
  return LEVELS.find(([max]) => ratio < max)?.[1] ?? '매우 붐빔'
}

/** 붐비는 시간대. 표본이 충분한 구간에서 붐빈 비율이 35% 이상인 첫 구간과 끝 구간 */
export function busyRange(points) {
  const busy = (points ?? []).filter((p) => p.reliable && p.ratio >= 0.35).map((p) => p.hour * 60 + p.minute)
  return busy.length ? [Math.min(...busy), Math.max(...busy) + 30] : null
}

export const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
