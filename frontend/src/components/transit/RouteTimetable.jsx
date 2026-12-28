import { useState } from 'react'
import { useNow } from '../../hooks/useNow'
import { useRouteTimetable, useRouteTimetableToday } from '../../hooks/useTransit'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import { Facts } from './Facts'
import TimeGrid from './TimeGrid'
import { nowMinutes, pickTable } from './format'
import { ORIGIN } from './routeInfo'

const DAYS = [
  { value: 'weekday', label: '평일' },
  { value: 'saturday', label: '토요일' },
  { value: 'sunday', label: '일요일, 공휴일' },
]

/** 기점 출발 시간표. 요일마다 따로 볼 수 있다. */
export default function RouteTimetable({ routeNo, outbound }) {
  // API 는 방향을 서울 기준 구분값으로 받는다.
  const category = outbound ? '하교' : '등교'
  const known = ORIGIN[routeNo] ? routeNo : null
  const { today, previous } = useRouteTimetableToday(known, category)
  useNow(30_000)
  const table = pickTable(today?.times, previous?.times, nowMinutes())
  // 자정 뒤 심야편이 남아 있으면 전날 요일이 지금 다니는 시간표다.
  const running = (table.isPrevious ? previous : today)?.schedule_type
  const [picked, setPicked] = useState(null)
  const day = picked ?? running ?? 'weekday'
  const { data, loading, error } = useRouteTimetable(known, category, day)
  if (!ORIGIN[routeNo]) return <p className="px-4 py-6 text-f15 text-ink-2">출발 시간표가 공개되지 않은 노선이에요. 지난 버스에서 실제로 온 시각을 볼 수 있어요.</p>
  const times = data?.times ?? []
  const isToday = day === running
  return (
    <div className="pt-3">
      <Segmented className="mx-4" label="요일" options={DAYS} value={day} onChange={setPicked} />
      <p className="px-4 py-3 text-f13 text-mute">
        {ORIGIN[routeNo][outbound ? 0 : 1]} 출발 시각{isToday && ', 오늘 시간표'}
      </p>
      {loading && !data && <Skeleton className="mx-4 mb-4 h-60" />}
      {error && !data && <p className="px-4 pb-6 text-f15 text-ink-2">시간표를 불러오지 못했어요</p>}
      <Facts times={times} />
      <TimeGrid items={times.map((time) => ({ time }))} now={isToday ? table.now : null} />
    </div>
  )
}
