import { useState } from 'react'
import { useBusTimetableByRoute } from '../../hooks/useBus'
import { todayKstDateString } from '../../utils/academicCalendar'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import { Facts } from './Facts'
import TimeGrid from './TimeGrid'
import { nowMinutes } from './format'

const DAYS = [
  { value: 'weekday', label: '평일' },
  { value: 'saturday', label: '토요일' },
  { value: 'sunday', label: '일요일, 공휴일' },
]
const ORIGIN = { 3400: ['시흥터미널', '강남역'], 3401: ['이마트', '석수역'], 5602: ['이마트 25174', '구로디지털단지역'], 6502: ['이마트', '사당역'] }

/** 기점 출발 시간표. 요일마다 따로 볼 수 있다. */
export default function RouteTimetable({ routeNo, outbound }) {
  // API 는 방향을 서울 기준 구분값으로 받는다.
  const category = outbound ? '하교' : '등교'
  const today = useBusTimetableByRoute(ORIGIN[routeNo] ? routeNo : null, { category, date: todayKstDateString() })
  const [picked, setPicked] = useState(null)
  const day = picked ?? today.data?.schedule_type ?? 'weekday'
  const { data, loading, error } = useBusTimetableByRoute(ORIGIN[routeNo] ? routeNo : null, { category, scheduleType: day })
  if (!ORIGIN[routeNo]) return <p className="px-4 py-6 text-f15 text-ink-2">출발 시간표가 공개되지 않은 노선이에요. 지난 버스에서 실제로 온 시각을 볼 수 있어요.</p>
  const times = data?.times ?? []
  const isToday = day === today.data?.schedule_type
  return (
    <div className="pt-3">
      <Segmented className="mx-4" label="요일" options={DAYS} value={day} onChange={setPicked} />
      <p className="px-4 py-3 text-f13 text-mute">
        {ORIGIN[routeNo][outbound ? 0 : 1]} 출발 시각{isToday && ', 오늘 시간표'}
      </p>
      {loading && !data && <Skeleton className="mx-4 mb-4 h-60" />}
      {error && !data && <p className="px-4 pb-6 text-f15 text-ink-2">시간표를 불러오지 못했어요</p>}
      <Facts times={times} />
      <TimeGrid items={times.map((time) => ({ time }))} nowMin={isToday ? nowMinutes() : null} />
    </div>
  )
}
