import { addDays, todayKstDateString } from '../utils/academicCalendar'
import { nowMinutes } from '../components/transit/format'
import { useApi } from './useApi'
import { useNow } from './useNow'

const enc = encodeURIComponent
const HALF_HOUR = 30 * 60_000
const SERVICE_DAY_START_MIN = 4 * 60

/** 정류소 번호 하나의 전광판. ageSec 은 받은 뒤 흐른 초다. */
export function useBoard(arsId) {
  const res = useApi(`/bus/board/${arsId}`, { interval: 30_000, enabled: Boolean(arsId) })
  const now = useNow(10_000)
  return { ...res, ageSec: res.fetchedAt ? Math.max(0, Math.floor((now - res.fetchedAt) / 1000)) : 0 }
}

export const useLiveBuses = (routeNo) => useApi(`/bus/live/${enc(routeNo)}`, { interval: 30_000, enabled: Boolean(routeNo) })

export const useArrivalLog = (routeNo, arsId) =>
  useApi(`/bus/log/${enc(routeNo)}/${arsId}`, { ttl: 60_000, enabled: Boolean(routeNo && arsId) })

// interval 은 켜 둔 앱에서 날이 바뀌었을 때 오늘의 요일을 다시 받기 위한 것이다.
export const useShuttleCalendar = () => useApi('/shuttle/calendar', { ttl: HALF_HOUR, interval: HALF_HOUR })

/**
 * 오늘 시간표. 04시 전에는 전날 운행의 심야편이 남아 있을 수 있어 전날 표도 함께 받는다.
 * 날짜를 주소에 넣으므로 자정이 지나면 새로 받는다. 고르는 일은 format.js 의 pickTable 이 한다.
 */
function useDayPair(pathOf) {
  const now = new Date(useNow(60_000))
  const date = todayKstDateString(now)
  const wantsPrevious = nowMinutes(now) < SERVICE_DAY_START_MIN
  const today = useApi(pathOf(date), { ttl: HALF_HOUR, enabled: pathOf(date) != null })
  const previousPath = wantsPrevious ? pathOf(addDays(date, -1)) : null
  const previous = useApi(previousPath, { ttl: HALF_HOUR, enabled: previousPath != null })
  return {
    today: today.data,
    previous: previousPath ? previous.data : null,
    loading: today.loading || (previousPath != null && previous.loading),
    error: today.error,
  }
}

export const useSubwayToday = () => useDayPair((date) => `/subway/timetable?date=${date}`)

/** category 는 API 의 방향 구분값이다. routeNo 가 없으면 부르지 않는다. */
export const useRouteTimetableToday = (routeNo, category) =>
  useDayPair((date) => (routeNo ? `/bus/timetable-by-route/${enc(routeNo)}?category=${enc(category)}&date=${date}` : null))

export const useSubwayDay = (dayType) => useApi(`/subway/timetable?day_type=${dayType}`, { ttl: HALF_HOUR })

export const useRouteTimetable = (routeNo, category, dayType) =>
  useApi(`/bus/timetable-by-route/${enc(routeNo)}?category=${enc(category)}&schedule_type=${dayType}`, { ttl: HALF_HOUR, enabled: Boolean(routeNo) })

export const useRoads = () => useApi('/traffic', { interval: 120_000 })

export const useRoadFlow = (direction, dayType) => useApi(`/traffic/flow?direction=${direction}&day_type=${dayType}`, { ttl: HALF_HOUR })
