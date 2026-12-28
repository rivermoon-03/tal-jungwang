import { DAY_MIN, minutesLabel, serviceMinutes, stopsLabel, upcoming } from './format'
import { ORIGIN } from './routeInfo'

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

// 폴링은 30초마다다. 이만큼 새 응답이 없으면 남은 시간을 더 줄여 보여줘도 틀린 값이 된다.
const STALE_SEC = 150
// 도착 예정에서 이만큼 지난 버스는 떠난 것으로 본다.
const GONE_SEC = 60

const remaining = (buses, ageSec) =>
  buses
    .map((b) => ({ ...b, seconds: b.seconds - ageSec }))
    .filter((b) => b.seconds > -GONE_SEC)
    .map((b) => ({ ...b, seconds: Math.max(0, b.seconds) }))
    .sort((a, b) => a.seconds - b.seconds)

function liveRow(buses) {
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

function timetableRow({ times, now }) {
  const list = upcoming(times, now)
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
  const down = !board || board.realtime_available === false || ageSec > STALE_SEC
  const timetable = new Map(departuresOf(board, nowMin).map((d) => [d.route, d]))
  const realtime = down ? [] : board.routes
  const seen = new Set(realtime.map((r) => r.route_no))
  const missing = [...new Set([...timetable.keys(), ...(realtime.length ? [] : fallbackRoutes)])]
    .filter((no) => !seen.has(no))
    .map((no) => ({ route_no: no, destination: null, stop_seq: null, buses: [] }))

  const rows = [...realtime, ...missing].map((r) => {
    const buses = remaining(r.buses, ageSec)
    return {
      key: `${r.route_no}:${r.stop_seq ?? ''}`,
      route: r.route_no,
      seq: r.stop_seq,
      // 운행 시간 전에는 GBIS 가 행선지를 주지 않는다. 시간표가 있는 노선은 기점의 반대쪽 끝으로 간다.
      dest: destLabel(r.destination) ?? (timetable.has(r.route_no) ? (ORIGIN[r.route_no]?.[1] ?? null) : null),
      ...(buses.length
        ? liveRow(buses)
        : timetable.has(r.route_no)
          ? timetableRow(timetable.get(r.route_no))
          : { kind: 'none', sortSec: Infinity, main: null, next: null }),
    }
  })
  rows.sort((a, b) => a.sortSec - b.sortSec)
  const isKnown = (r) => known.includes(r.route)
  return {
    down,
    rows: rows.filter((r) => isKnown(r) && r.kind !== 'none'),
    quiet: rows.filter((r) => isKnown(r) && r.kind === 'none'),
    others: rows.filter((r) => !isKnown(r) && r.kind === 'live'),
  }
}

/** 이 정류장에서 출발하는 노선. 서버가 전날 운행의 심야편이라고 알려주면 그 운행일의 분으로 센다. */
export function departuresOf(board, nowMin) {
  return (board?.departures ?? []).map((d) => ({ route: d.route_no, times: d.times, now: d.previous_day ? nowMin + DAY_MIN : nowMin }))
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

/** 가장 붐비는 구간. 표본이 충분하고 붐빈 비율이 35% 이상인 칸이 이어진 구간 중 가장 심한 것이다. */
export function busyRange(points) {
  const busy = (points ?? [])
    .filter((p) => p.reliable && p.ratio >= 0.35)
    .map((p) => ({ at: p.hour * 60 + p.minute, ratio: p.ratio }))
    .sort((a, b) => a.at - b.at)
  const runs = []
  for (const p of busy) {
    const run = runs.at(-1)
    if (run && p.at - run.to <= 30) Object.assign(run, { to: p.at, peak: Math.max(run.peak, p.ratio) })
    else runs.push({ from: p.at, to: p.at, peak: p.ratio })
  }
  const top = runs.sort((a, b) => b.peak - a.peak)[0]
  return top ? [top.from, top.to + 30] : null
}

export const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
