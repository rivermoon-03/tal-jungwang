// 교통 화면 공용 표시 규칙. 숫자 해석을 한 곳에서만 한다.
import { IMMINENT_LABEL, IMMINENT_THRESHOLD_SEC } from '../../utils/eta'

const ARRIVING_LABEL = `${IMMINENT_LABEL} 도착`
export const DEPARTING_LABEL = `${IMMINENT_LABEL} 출발`

/** 남은 초 → 임박 문구 또는 N분 */
export function minutesLabel(sec) {
  if (sec == null) return null
  if (sec <= IMMINENT_THRESHOLD_SEC) return ARRIVING_LABEL
  // 올림이나 반올림을 하면 239초가 4분으로 보여 버스를 놓친다.
  return `${Math.floor(sec / 60)}분`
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
export const DAY_MIN = 24 * 60

/** "HH:MM" → 운행일 기준 분. 00:30 은 1470 이 되어 23:50 뒤에 온다. */
export function serviceMinutes(hhmm) {
  const m = clockToMinutes(hhmm)
  return m != null && m < SERVICE_DAY_START_MIN ? m + DAY_MIN : m
}

/**
 * 지금 볼 시간표를 고른다. 04시 전에는 전날 표에 아직 남은 심야편이 있으면 그 표를, 없으면 오늘 표를 쓴다.
 * 평일과 휴일이 바뀌는 밤에 두 표가 달라서 하나로는 막차를 맞힐 수 없다.
 * now 는 고른 표의 운행일 기준 분이다.
 */
export function pickTable(today, previous, nowMin) {
  const late = nowMin + DAY_MIN
  if (nowMin < SERVICE_DAY_START_MIN && previous?.some((t) => serviceMinutes(t) >= late)) return { times: previous, now: late, isPrevious: true }
  return { times: today ?? [], now: nowMin, isPrevious: false }
}

/** 기다리는 시간. 한 시간이 넘으면 시간으로 나눠 적는다. */
export function waitLabel(min) {
  if (min < 60) return `${min}분 뒤`
  const rest = min % 60
  return `${Math.floor(min / 60)}시간${rest ? ` ${rest}분` : ''} 뒤`
}

/** 남은 출발 시각. now 는 운행일 기준 분이다. */
export function upcoming(times, now, limit = 2) {
  return (times ?? [])
    .map((time) => ({ time, wait: serviceMinutes(time) - now }))
    .filter((t) => t.wait >= 0)
    .sort((a, b) => a.wait - b.wait)
    .slice(0, limit)
}

export function nowMinutes(now = new Date()) {
  const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60_000)
  return kst.getHours() * 60 + kst.getMinutes()
}
