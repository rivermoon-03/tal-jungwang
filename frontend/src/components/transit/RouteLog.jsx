import { useState } from 'react'
import { useArrivalLog } from '../../hooks/useTransit'
import { getStop } from '../../data/stops'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import Crowd from './Crowd'
import TimeGrid from './TimeGrid'
import { CROWDED, nearestArrival } from './board'
import { serviceMinutes } from './format'

const WEEKS = ['오늘', '지난주', '2주 전', '3주 전'].map((label, value) => ({ label, value }))
const dayText = (date) => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

/** 이 정류장에 실제로 도착한 시각. 시각을 누르면 그 버스의 기록과 다른 주의 같은 시간대를 함께 보여준다. */
export default function RouteLog({ routeNo, stopId }) {
  const { data, loading, error } = useArrivalLog(routeNo, stopId)
  const [week, setWeek] = useState(0)
  const [picked, setPicked] = useState(null)
  if (!stopId) return <p className="px-4 py-6 text-f15 text-ink-2">이 방면은 도착 시각을 아직 모으지 않아요</p>
  if (loading && !data) return <Skeleton className="m-4 h-60" />
  if (!data) return <p className="px-4 py-6 text-f15 text-ink-2">{error ? '지난 기록을 불러오지 못했어요' : '이 방면은 도착 시각을 아직 모으지 않아요'}</p>

  const stop = getStop(stopId)
  const { date, arrivals } = data.days[week]
  const index = Math.max(0, picked ? arrivals.findIndex((a) => a[0] === picked) : arrivals.length - 1)
  const cur = arrivals[index]
  const tone = new Map(arrivals.map((a) => [a[0], a[2] >= 3 ? 'text-imminent font-extrabold' : 'text-ink']))
  return (
    <div className="pt-3">
      <Segmented className="mx-4" label="주" options={WEEKS} value={week} onChange={(w) => { setWeek(w); setPicked(null) }} />
      {!cur ? (
        <p className="px-4 py-6 text-f15 text-ink-2">{dayText(date)}에는 기록이 없어요</p>
      ) : (
        <>
          <div aria-live="polite" className="mx-4 mt-3 rounded-lg border border-line p-3.5 text-f14 tabular-nums">
            <p className="flex items-center gap-1.5 text-ink">
              <b className="text-f17 font-extrabold">{cur[0]}</b> 도착 <Crowd level={cur[2]} />
            </p>
            <dl className="mt-2 grid grid-cols-[104px_1fr] gap-x-2 gap-y-1">
              <Item label="차량">{cur[1]}</Item>
              <Item label="앞차와 간격">{index ? `${serviceMinutes(cur[0]) - serviceMinutes(arrivals[index - 1][0])}분` : '첫 기록'}</Item>
              {WEEKS.filter((w) => w.value !== week).map((w) => {
                const near = nearestArrival(data.days[w.value].arrivals, cur[0])
                return <Item key={w.value} label={`${w.label} 이맘때`}>{near ? [near[0], CROWDED[near[2] ?? 0]].filter(Boolean).join(' ') : '기록 없음'}</Item>
              })}
            </dl>
          </div>
          <p className="px-4 py-3 text-f13 text-mute">
            {dayText(date)}, {stop.name} {stop.id}에 {arrivals.length}번 도착했어요. 시각을 누르면 그 버스의 기록이 나와요
          </p>
          <TimeGrid items={arrivals.map(([time]) => ({ time }))} onPick={setPicked} picked={cur[0]} toneOf={(x) => tone.get(x.time)} showLast={false} />
        </>
      )}
    </div>
  )
}

function Item({ label, children }) {
  return (
    <>
      <dt className="text-mute">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </>
  )
}
