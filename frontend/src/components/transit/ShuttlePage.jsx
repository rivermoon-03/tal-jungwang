import { useState } from 'react'
import { useNow } from '../../hooks/useNow'
import { useShuttleCalendar } from '../../hooks/useTransit'
import { getStop } from '../../data/stops'
import useAppStore from '../../stores/useAppStore'
import { navigate } from '../../lib/nav'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import { BackBar, Chips, Column, Empty, LinkRow, PageBody, Section, TabBar } from '../kit/layout'
import { Facts, NextPair } from './Facts'
import RoadSection from './RoadSection'
import TimeGrid from './TimeGrid'
import { nowMinutes, upcoming, waitLabel } from './format'
import { ROAD_DIRECTIONS } from './road'
import { SHUTTLE_DIRECTIONS, currentPeriod, entriesOf, hasReturnTrips, periodGroups, specialNotes } from './shuttleCalendar'

const DAYS = [
  { value: 'weekday', label: '평일' },
  { value: 'saturday', label: '토요일' },
  { value: 'sunday', label: '일요일, 공휴일' },
]

const pairOf = (t) => t && { main: t.wait === 0 ? '지금 출발' : t.time, sub: t.wait === 0 ? `${t.time} 시간표` : waitLabel(t.wait), soon: t.wait < 4 }
const shortDate = (d) => d.slice(2).replaceAll('-', '.')

export default function ShuttlePage({ dir }) {
  const direction = SHUTTLE_DIRECTIONS.find((d) => d.value === dir) ?? SHUTTLE_DIRECTIONS[0]
  const { data, loading } = useShuttleCalendar()
  return (
    <div>
      <BackBar title="셔틀" />
      <TabBar label="방향" options={SHUTTLE_DIRECTIONS} value={direction.value} onChange={(v) => navigate(`/transit/shuttle?dir=${v}`, { replace: true })} />
      {loading && !data ? (
        <Skeleton className="m-4 h-72" />
      ) : !data ? (
        <Empty>셔틀 시간표를 불러오지 못했어요</Empty>
      ) : (
        <PageBody columns="400px minmax(0,1fr)">
          <Column>
            <TodayCard direction={direction} calendar={data} />
            <div className="contents max-md:hidden">
              <Guide direction={direction} />
            </div>
          </Column>
          <Timetable key={direction.value} direction={direction} calendar={data} />
          <div className="contents md:hidden">
            <Guide direction={direction} />
          </div>
        </PageBody>
      )}
    </div>
  )
}

function TodayCard({ direction, calendar }) {
  useNow(30_000)
  const period = currentPeriod(calendar)
  const times = entriesOf(period, direction.value, calendar.day_type).map((e) => e.depart_at)
  const left = upcoming(times, nowMinutes(), Infinity)
  return (
    <Section>
      <div className="px-4 pb-3 pt-4">
        <h1 className="text-f18 font-extrabold text-ink">셔틀 {direction.label}</h1>
        <p className="text-f14 text-mute">{direction.from}</p>
      </div>
      <NextPair current={pairOf(left[0])} next={pairOf(left[1])} />
      <p className="border-t border-line-soft px-4 py-3 text-f14 text-ink-2">
        {left.length ? (
          <>
            오늘 막차 <b className="font-extrabold tabular-nums text-ink">{left.at(-1).time}</b>, {left.length}편 남았어요
          </>
        ) : !period ? (
          '운행 기간이 아직 등록되지 않았어요'
        ) : times.length ? (
          '오늘 운행이 끝났어요'
        ) : (
          '오늘은 다니지 않는 날이에요'
        )}
      </p>
    </Section>
  )
}

function Guide({ direction }) {
  const setSelected = useAppStore((s) => s.setSelectedStop)
  const stop = direction.stop && getStop(direction.stop)
  const road = ROAD_DIRECTIONS.filter((d) => d.value === direction.road)
  const spot = direction.spot ?? stop?.toward.split(', ')[1]
  return (
    <>
      <Section title="타는 곳">
        {stop ? (
          <LinkRow
            title={stop.name}
            desc={spot}
            trailing={<span className="text-f14 font-extrabold text-accent-ink">지도</span>}
            onClick={() => {
              setSelected(stop.id)
              navigate('/')
            }}
          />
        ) : (
          <p className="px-4 pb-4 text-f15 text-ink">{spot}</p>
        )}
      </Section>
      {road.length > 0 && <RoadSection directions={road} title="지금 가는 길" />}
      <Section title="이용 안내">
        <dl className="grid grid-cols-[84px_1fr] gap-x-2 gap-y-2 px-4 pb-4 text-f14">
          <dt className="text-mute">걸리는 시간</dt>
          <dd className="text-ink">본캠과 정왕역 사이 약 10분, 퇴근 시간에는 20~30분</dd>
          <dt className="text-mute">탑승</dt>
          <dd className="text-ink">붐비면 외부인은 타지 못할 수 있어요. 음료는 들고 탈 수 없어요</dd>
          <dt className="text-mute">문의</dt>
          <dd className="text-ink">
            학생생활복지센터 <a href="tel:03180410082" className="tabular-nums underline underline-offset-2">031-8041-0082</a>
          </dd>
        </dl>
      </Section>
    </>
  )
}

/** 학기, 방학, 계절학기마다 요일별 전체 시간표 */
function Timetable({ direction, calendar }) {
  const groups = periodGroups(calendar)
  const current = currentPeriod(calendar)
  const [groupKey, setGroupKey] = useState(groups[0]?.key)
  const [periodId, setPeriodId] = useState(null)
  const [pickedDay, setDay] = useState(null)
  const day = pickedDay ?? calendar.day_type
  useNow(30_000)
  const group = groups.find((g) => g.key === groupKey)
  if (!group) return <Section title="전체 시간표"><Empty>등록된 운행 기간이 없어요</Empty></Section>

  const period = group.periods.find((p) => p.id === periodId) ?? group.periods.find((p) => p.id === current?.id) ?? group.periods[0]
  const entries = entriesOf(period, direction.value, day)
  const live = period.id === current?.id && day === calendar.day_type
  const notes = specialNotes(entries)
  return (
    <Section title="전체 시간표">
      <Chips label="기간" options={groups.map((g) => ({ value: g.key, label: g.isCurrent ? `${g.key} (지금)` : g.key }))} value={groupKey} onChange={(k) => { setGroupKey(k); setPeriodId(null) }} />
      {group.periods.length > 1 && <Chips label="세부 기간" options={group.periods.map((p) => ({ value: p.id, label: p.short }))} value={period.id} onChange={setPeriodId} />}
      <Segmented className="mx-4" label="요일" options={DAYS} value={day} onChange={setDay} />
      <p className="px-4 py-3 text-f13 tabular-nums text-mute">
        {period.short}  {shortDate(period.start_date)}~{shortDate(period.end_date)}
      </p>
      {entries.length === 0 ? (
        <Empty>{DAYS.find((d) => d.value === day).label}에는 {direction.label} 셔틀이 다니지 않아요</Empty>
      ) : (
        <>
          <Facts times={entries.map((e) => e.depart_at)} />
          <TimeGrid items={entries.map((e) => ({ time: e.depart_at, note: e.note }))} now={live ? nowMinutes() : null} />
          {hasReturnTrips(entries) && <p className="border-t border-line-soft px-4 py-3 text-f13 text-mute">회: 정왕역에 도착한 하차 버스를 이어서 타는 편이에요. 시각은 학교 출발 8분 뒤로 계산했어요</p>}
          {notes.length > 0 && (
            <ul className="border-t border-line-soft px-4 py-3 text-f13 tabular-nums text-mute">
              {notes.map((n) => <li key={n.time}>{n.time} 편은 {n.note}</li>)}
            </ul>
          )}
        </>
      )}
    </Section>
  )
}
