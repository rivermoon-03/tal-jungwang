// 교통 화면 공용 표시 규칙. 숫자 해석을 한 곳에서만 한다.
import { IMMINENT_LABEL, IMMINENT_THRESHOLD_SEC } from '../../utils/eta'

export const SOON_SEC = 180
export const ARRIVING_LABEL = `${IMMINENT_LABEL} 도착`

/** 남은 초 → 임박 문구 또는 N분 */
export function minutesLabel(sec) {
  if (sec == null) return null
  if (sec <= IMMINENT_THRESHOLD_SEC) return ARRIVING_LABEL
  // 올림이나 반올림을 하면 239초가 4분으로 보여 버스를 놓친다.
  return `${Math.floor(sec / 60)}분`
}

export function isSoon(sec) {
  return sec != null && sec <= SOON_SEC
}

export function stopsLabel(n) {
  return n > 0 ? `${n}정거장 전` : null
}

/** "HH:MM" 또는 "HH:MM:SS" → 자정 기준 분 */
export function clockToMinutes(hhmm) {
  if (!hhmm) return null
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

// 04시 이전 출발은 전날 운행의 끝이다. 백엔드(push_notifier, bus, subway)와 같은 경계다.
const SERVICE_DAY_START_MIN = 4 * 60
const DAY_MIN = 24 * 60

/** "HH:MM" → 운행일 기준 분. 00:30 은 1470 이 되어 23:50 뒤에 온다. */
export function serviceMinutes(hhmm) {
  const m = clockToMinutes(hhmm)
  return m != null && m < SERVICE_DAY_START_MIN ? m + DAY_MIN : m
}

/**
 * 하루 시간표에서 다음 출발과 막차. nowMin 은 자정 기준 지금 분이다.
 * 자정 뒤에는 전날 운행이 남아 있으면 그 운행을, 다 끝났으면 오늘 첫차를 다음으로 본다.
 */
export function departures(times, nowMin) {
  const list = (times ?? [])
    .map((raw) => ({ raw, total: serviceMinutes(raw) }))
    .filter((x) => x.total != null)
    .sort((a, b) => a.total - b.total)
  const late = nowMin + DAY_MIN
  const isLateNight = nowMin >= 0 && nowMin < SERVICE_DAY_START_MIN && list.some((x) => x.total >= late)
  const now = isLateNight ? late : nowMin
  const next = list.find((x) => x.total >= now)
  return { now, next: next?.raw ?? null, wait: next ? next.total - now : null, last: list.at(-1)?.raw ?? null }
}

export function nowMinutes(now = new Date()) {
  const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60_000)
  return kst.getHours() * 60 + kst.getMinutes()
}

/** "HH:MM" 목록 → [{ hour, mins: [mm] }] (운행 순. 자정 뒤는 hour 24 부터) */
export function groupByHour(times) {
  const map = new Map()
  for (const t of times ?? []) {
    const m = serviceMinutes(t)
    if (m == null) continue
    const hour = Math.floor(m / 60)
    if (!map.has(hour)) map.set(hour, [])
    map.get(hour).push({ min: m % 60, total: m, raw: t })
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([hour, mins]) => ({ hour, mins }))
}

/** 평소 대비 차이(분, +는 늦음) → 사람 말 */
export function delayVerdict(deltaMin) {
  if (deltaMin == null) return null
  const a = Math.abs(deltaMin)
  if (a <= 2) return '평소와 비슷해요'
  const dir = deltaMin > 0 ? '늦어요' : '빨라요'
  return `평소보다 ${a <= 5 ? '조금' : '많이'} ${dir}`
}

/**
 * 오늘 도착 예정 시각을 지난 같은 요일들의 가장 가까운 도착과 비교한다.
 * 30분 안에 짝이 있는 날이 2개 이상일 때만 중앙값을 낸다.
 */
export function historyDelta(columns, etaSec, nowMin) {
  if (etaSec == null || !columns?.length) return null
  const target = nowMin + Math.round(etaSec / 60)
  const deltas = []
  for (const col of columns) {
    let best = null
    for (const t of col.times ?? []) {
      const m = clockToMinutes(t)
      if (m == null) continue
      if (best == null || Math.abs(target - m) < Math.abs(target - best)) best = m
    }
    if (best != null && Math.abs(target - best) <= 30) deltas.push(target - best)
  }
  if (deltas.length < 2) return null
  const s = [...deltas].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

/** times 중 nowMin 과 가장 가까운 시각. 같으면 앞선 시각 */
export function nearestTime(times, nowMin) {
  let best = null
  let bestGap = Infinity
  for (const t of times ?? []) {
    const m = clockToMinutes(t)
    if (m == null) continue
    const gap = Math.abs(m - nowMin)
    if (gap < bestGap) {
      best = t
      bestGap = gap
    }
  }
  return best
}
