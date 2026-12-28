import { useArrivalLog } from '../../hooks/useTransit'
import { Skeleton } from '../kit/bits'
import { busyRange, hhmm, ratioLabel } from './board'
import { nowMinutes } from './format'
import { slotOf } from './road'

const isWeekend = () => ['Sat', 'Sun'].includes(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(new Date()))

/** 붐비는 시간과 버스 간격 */
export default function RouteStats({ routeNo, stopId }) {
  const { data, loading, error } = useArrivalLog(routeNo, stopId)
  if (loading && !data && stopId) return <Skeleton className="m-4 h-48" />
  if (error && !data) return <p className="px-4 py-6 text-f15 text-ink-2">통계를 불러오지 못했어요</p>
  const kind = isWeekend() ? 'weekend' : 'weekday'
  const points = (data?.crowding?.[kind] ?? []).filter((p) => p.ratio != null && p.hour >= 6)
  const gap = data?.interval
  const hasGap = gap?.p50_min != null && !gap.is_low_sample
  if (!points.length && !hasGap) return <p className="px-4 py-6 text-f15 text-ink-2">아직 모인 통계가 없어요</p>
  return (
    <div className="space-y-6 px-4 py-4 tabular-nums">
      {points.length > 0 && <Busy points={points} dayLabel={kind === 'weekday' ? '평일' : '주말'} />}
      {hasGap && <Gap gap={gap} />}
    </div>
  )
}

function Busy({ points, dayLabel }) {
  const slot = slotOf(nowMinutes())
  const at = (p) => p.hour * 60 + p.minute
  const now = points.find((p) => at(p) === slot)
  const range = busyRange(points)
  const summary = range ? `${hhmm(range[0])}~${hhmm(range[1])}에 가장 붐벼요` : '크게 붐비는 시간이 없어요'
  const by = new Map(points.map((p) => [at(p), p]))
  return (
    <section>
      <h2 className="text-f17 font-extrabold text-ink">붐비는 시간</h2>
      <p className="py-2 text-f15 text-ink">
        {now?.reliable && <>지금은 <b className="font-extrabold">{ratioLabel(now.ratio)}</b>. </>}
        {summary}
      </p>
      <div role="img" aria-label={summary} className="flex h-[72px] items-end gap-0.5 border-b border-line">
        {Array.from({ length: 36 }, (_, i) => {
          const p = by.get(360 + i * 30)
          if (!p) return <i key={i} className="flex-1" />
          const color = p.ratio >= 0.35 ? 'bg-imminent' : p.ratio >= 0.15 ? 'bg-imminent/55' : 'bg-mute-2'
          return <i key={i} className={`flex-1 rounded-t-sm ${color} ${p.reliable ? '' : 'opacity-40'} ${360 + i * 30 === slot ? 'outline outline-2 outline-offset-1 outline-ink' : ''}`} style={{ height: `${Math.max(4, Math.min(1, p.ratio / 0.6) * 100)}%` }} />
        })}
      </div>
      <div className="mt-1 flex justify-between text-f12 text-mute"><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>
      <p className="mt-2 text-f12 text-mute">
        최근 60일 {dayLabel}에 도착한 버스 중 붐빈 버스의 비율{points.some((p) => p.estimated) && '. 일부 시간은 직접 확인한 값'}
      </p>
    </section>
  )
}

function Gap({ gap }) {
  const max = Math.max(30, gap.p90_min * 1.1)
  const left = (v) => `${(v / max) * 100}%`
  return (
    <section>
      <h2 className="text-f17 font-extrabold text-ink">버스 간격</h2>
      <p className="py-2 text-f15 text-ink">
        이 시간대에는 한 대가 지나고 다음 차까지 <b className="font-extrabold">보통 {gap.p50_min}분</b>
      </p>
      <div role="img" aria-label={`빠르면 ${gap.p10_min}분, 보통 ${gap.p50_min}분, 늦으면 ${gap.p90_min}분`} className="relative my-1 h-4">
        <i className="absolute inset-x-0 top-1.5 h-1 rounded-full bg-surface-3" />
        <i className="absolute top-1.5 h-1 rounded-full bg-accent/45" style={{ left: left(gap.p10_min), width: left(gap.p90_min - gap.p10_min) }} />
        <i className="absolute top-0.5 -ml-[7px] h-3.5 w-3.5 rounded-full border-2 border-surface bg-accent" style={{ left: left(gap.p50_min) }} />
      </div>
      <div className="flex justify-between text-f12 text-mute"><span>빠르면 {gap.p10_min}분</span><span>늦으면 {gap.p90_min}분</span></div>
      <p className="mt-1 text-f12 text-mute">최근 도착 {gap.sample_size}번 기록</p>
    </section>
  )
}
