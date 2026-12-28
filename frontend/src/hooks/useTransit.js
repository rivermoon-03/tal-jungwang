import { useApi } from './useApi'
import { useNow } from './useNow'

const enc = encodeURIComponent

/** 정류소 번호 하나의 전광판. ageSec 은 받은 뒤 흐른 초다. */
export function useBoard(arsId) {
  const res = useApi(`/bus/board/${arsId}`, { interval: 30_000, enabled: Boolean(arsId) })
  const now = useNow(10_000)
  return { ...res, ageSec: res.fetchedAt ? Math.max(0, Math.floor((now - res.fetchedAt) / 1000)) : 0 }
}

export const useLiveBuses = (routeNo) => useApi(`/bus/live/${enc(routeNo)}`, { interval: 30_000, enabled: Boolean(routeNo) })

export const useArrivalLog = (routeNo, arsId) =>
  useApi(`/bus/log/${enc(routeNo)}/${arsId}`, { ttl: 60_000, enabled: Boolean(routeNo && arsId) })

export const useShuttleCalendar = ({ enabled = true } = {}) => useApi('/shuttle/calendar', { ttl: 30 * 60_000, enabled })

/** dayType 을 비우면 오늘 시간표다. 공휴일 판정은 서버가 한다. */
export const useSubwayDay = (dayType, { enabled = true } = {}) =>
  useApi(`/subway/timetable${dayType ? `?day_type=${dayType}` : ''}`, { ttl: 30 * 60_000, enabled })

export const useRoads = () => useApi('/traffic', { interval: 60_000 })

export const useRoadFlow = (direction, dayType) =>
  useApi(`/traffic/flow?direction=${direction}&day_type=${dayType}`, { ttl: 30 * 60_000 })
