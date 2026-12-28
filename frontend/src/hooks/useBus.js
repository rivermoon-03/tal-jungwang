import { useApi } from './useApi'

// 오늘 시간표는 scheduleType 대신 date 로 묻는다. 공휴일 판정은 서버만 할 수 있고,
// 날짜가 URL 에 있어야 HTTP 캐시가 어제 시간표를 돌려주지 않는다.
export function useBusTimetableByRoute(routeNumber, { stopId, requireStopId = false, scheduleType, date, category } = {}) {
  const params = new URLSearchParams()
  if (stopId != null) params.set('stop_id', stopId)
  if (scheduleType != null) params.set('schedule_type', scheduleType)
  if (date != null) params.set('date', date)
  if (category != null) params.set('category', category)
  const qs = params.toString() ? `?${params.toString()}` : ''
  const ready = routeNumber != null && (!requireStopId || stopId != null)
  return useApi(ready ? `/bus/timetable-by-route/${routeNumber}${qs}` : null, {
    enabled: ready,
  })
}
