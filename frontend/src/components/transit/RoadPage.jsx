import { useState } from 'react'
import { useRoadFlow, useRoads } from '../../hooks/useTransit'
import { getStop } from '../../data/stops'
import { linkProps, navigate } from '../../lib/nav'
import Segmented from '../kit/Segmented'
import { BackBar, Column, Empty, LinkRow, PageBody, Section, TabBar } from '../kit/layout'
import { NextPair } from './Facts'
import RoadBadge from './RoadBadge'
import { hhmm } from './board'
import { nowMinutes } from './format'
import { ROAD_DIRECTIONS, jamRange, mayuro, passMinutes, roadLevel, slotOf, speedSlots } from './road'

const DAYS = [
  { value: 'weekday', label: '평일' },
  { value: 'weekend', label: '주말' },
]
const TOP_SPEED = 35

const isWeekend = () => ['Sat', 'Sun'].includes(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(new Date()))

export default function RoadPage({ dir }) {
  const d = ROAD_DIRECTIONS.find((x) => x.value === dir) ?? ROAD_DIRECTIONS[0]
  const [day, setDay] = useState(() => (isWeekend() ? 'weekend' : 'weekday'))
  const { data, error } = useRoads()
  const today = useRoadFlow(d.value, isWeekend() ? 'weekend' : 'weekday')
  const flow = useRoadFlow(d.value, day)
  const road = mayuro(data, d.value)
  const nowSlot = slotOf(nowMinutes())
  const usual = speedSlots(today.data?.points).find((s) => s.at === nowSlot)?.speed
  const diff = road && usual != null ? road.speed - usual : null

  return (
    <div>
      <BackBar title="마유로 교통" />
      <TabBar label="방향" options={ROAD_DIRECTIONS} value={d.value} onChange={(v) => navigate(`/transit/road?dir=${v}`, { replace: true })} />
      <PageBody columns="400px minmax(0,1fr)">
        <Column>
          <Section>
            <div className="flex items-center justify-between px-4 pb-3 pt-4">
              <div>
                <h1 className="text-f18 font-extrabold text-ink">마유로 {d.label}</h1>
                <p className="text-f14 text-mute">{d.desc}</p>
              </div>
              {road && <span className="text-f15"><RoadBadge speed={road.speed} /></span>}
            </div>
            {road ? (
              <>
                <NextPair
                  labels={['지금 속도', '지나는 시간']}
                  current={{ main: `${road.speed}km/h`, sub: `${(road.distance_meters / 1000).toFixed(1)}km 구간`, soon: roadLevel(road.speed) === 'jam' }}
                  next={{ main: `약 ${passMinutes(road)}분`, sub: ' ' }}
                />
                {diff != null && (
                  <p className="border-t border-line-soft px-4 py-3 text-f14 text-ink-2">
                    {isWeekend() ? '주말' : '평일'} 이 시간 평균은 <b className="font-extrabold text-ink">{usual.toFixed(1)}km/h</b>예요. {Math.abs(diff) < 1 ? '평소와 비슷해요' : diff < 0 ? '평소보다 느려요' : '평소보다 빨라요'}
                  </p>
                )}
              </>
            ) : (
              <Empty>{error ? '교통 정보를 불러오지 못했어요' : data ? '지금은 교통 정보가 없어요' : '교통 정보를 불러오는 중이에요'}</Empty>
            )}
          </Section>
          <Section title="이 길로 다니는 버스와 셔틀">
            {d.stops.map(getStop).map((s) => (
              <LinkRow key={s.id} as="a" {...linkProps(`/transit/stop/${s.id}`)} title={s.name} desc={s.toward} />
            ))}
          </Section>
        </Column>
        <Section title="시간대별 평균 속도">
          <div className="px-4 pb-4">
            <Segmented label="요일" options={DAYS} value={day} onChange={setDay} />
            <SpeedChart key={`${d.value}${day}`} data={flow.data} loading={flow.loading} error={flow.error} dayLabel={DAYS.find((x) => x.value === day).label} nowSlot={nowSlot} />
          </div>
        </Section>
      </PageBody>
    </div>
  )
}

function SpeedChart({ data, loading, error, dayLabel, nowSlot }) {
  const slots = speedSlots(data?.points)
  const known = slots.filter((s) => s.speed != null)
  const [picked, setPicked] = useState(null)
  if (!known.length) return <p className="py-6 text-f15 text-ink-2">{loading ? '기록을 불러오는 중이에요' : error ? '기록을 불러오지 못했어요' : '아직 모인 기록이 없어요'}</p>
  const jam = jamRange(slots)
  const shown = known.find((s) => s.at === (picked ?? nowSlot)) ?? jam?.low ?? known[0]
  return (
    <div className="tabular-nums">
      <p className="pt-3 text-f15 text-ink">
        {jam ? `${hhmm(jam.from)}~${hhmm(jam.to)}에 가장 막혀요. ${hhmm(jam.low.at)}에는 평균 ${jam.low.speed.toFixed(1)}km/h까지 떨어져요` : `${dayLabel}에는 크게 막히는 시간이 없어요`}
      </p>
      <p aria-live="polite" className="flex items-center gap-1.5 py-2.5 text-f14 text-ink-2">
        <b className="font-extrabold text-ink">{hhmm(shown.at)}</b> 평균 <b className="font-extrabold text-ink">{shown.speed.toFixed(1)}km/h</b> <RoadBadge speed={shown.speed} />
      </p>
      <div className="relative ml-6 h-[150px] border-b border-line">
        {[30, 15].map((v) => (
          <span key={v} className="absolute -left-6 right-0 border-t border-line-soft pt-0.5 text-f12 leading-none text-mute" style={{ bottom: `${(v / TOP_SPEED) * 100}%`, transform: 'translateY(100%)' }}>{v}</span>
        ))}
        <div className="absolute inset-0 flex gap-0.5">
          {slots.map((s) =>
            s.speed == null ? (
              <span key={s.at} className="flex-1" />
            ) : (
              <button
                key={s.at}
                type="button"
                aria-pressed={s === shown}
                aria-label={`${hhmm(s.at)} 평균 ${s.speed.toFixed(1)}km/h`}
                onClick={() => setPicked(s.at)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setPicked(s.at)}
                className={`flex h-full min-w-0 flex-1 items-end ${s === shown ? 'bg-surface-3' : ''}`}
              >
                <i className="w-full rounded-t-[3px]" style={{ height: `${Math.min(100, (s.speed / TOP_SPEED) * 100)}%`, background: `var(--road-${roadLevel(s.speed)})` }} />
              </button>
            ),
          )}
        </div>
      </div>
      <div className="ml-6 mt-1 flex justify-between text-f12 text-mute"><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>
      <div className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-f12 text-ink-2">
        {[['free', '원활 17km/h 이상'], ['slow', '서행 10~17'], ['jam', '정체 10 미만']].map(([k, t]) => (
          <span key={k} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: `var(--road-${k})` }} />{t}</span>
        ))}
      </div>
      <p className="mt-2 text-f12 text-mute">최근 60일 가운데 {dayLabel} {data.sample_days}일 기록. 빈 칸은 기록이 없는 시간이에요</p>
    </div>
  )
}
