import { useState } from 'react'
import { useNow } from '../../hooks/useNow'
import { useSubwayDay, useSubwayToday } from '../../hooks/useTransit'
import { navigate } from '../../lib/nav'
import { tjLineColor } from '../common/lineColor'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import { BackBar, PageBody, Section, TabBar } from '../kit/layout'
import { Facts, NextPair } from './Facts'
import TimeGrid from './TimeGrid'
import { DEPARTING_LABEL, nowMinutes, pickTable, upcoming } from './format'
import { SUBWAY_LINES, SUBWAY_STATIONS, findDir } from './subwayConfig'

const DAYS = [
  { value: 'weekday', label: '평일' },
  { value: 'sunday', label: '토요일, 일요일, 공휴일' },
]
const DIRECTIONS = SUBWAY_STATIONS.flatMap((s) =>
  SUBWAY_LINES[s].flatMap((l) => l.dirs.map((d) => ({ value: d.key, label: `${s === '정왕' ? '' : `${s} `}${l.line} ${d.label.replace(' 방면', '')}` }))),
)

/** 지하철은 시간표 기준으로만 보여준다. 실시간 API 가 시간표와 자주 어긋나 걷어냈다. */
export default function SubwayPage({ dirKey }) {
  const dir = findDir(dirKey) ?? findDir(DIRECTIONS[0].value)
  const { today, previous, loading: waiting, error } = useSubwayToday()
  useNow(30_000)
  const timesOf = (table) => table?.[dir.key]?.map((t) => t.depart_at)
  const table = pickTable(timesOf(today), timesOf(previous), nowMinutes())
  // 자정 뒤 심야편이 남아 있으면 전날 요일이 지금 다니는 시간표다.
  const running = table.isPrevious ? previous : today
  const [picked, setPicked] = useState(null)
  const day = picked ?? running?.day_type ?? 'weekday'
  const { data, loading } = useSubwayDay(day)
  const destOf = new Map((running?.[dir.key] ?? []).map((t) => [t.depart_at, t.destination]))
  const left = upcoming(table.times, table.now, Infinity)
  const pair = (t) => t && { main: t.wait === 0 ? DEPARTING_LABEL : `${t.wait}분`, sub: `${t.time} 출발, ${destOf.get(t.time)}행`, soon: t.wait < 4 }

  const list = data?.[dir.key] ?? []
  // 가장 많은 행선지는 표시하지 않고 다른 것만 줄여 적는다.
  const countOf = (d) => list.filter((t) => t.destination === d).length
  const dests = [...new Set(list.map((t) => t.destination))].sort((a, b) => countOf(b) - countOf(a))
  return (
    <div>
      <BackBar title={`${dir.station}역 지하철`} />
      <TabBar label="방향" options={DIRECTIONS} value={dir.key} onChange={(k) => navigate(`/transit/subway?key=${k}`, { replace: true })} />
      <PageBody columns="400px minmax(0,1fr)">
        <Section>
          <div className="px-4 pb-3 pt-4">
            <h1 className="text-f18 font-extrabold text-ink">
              <span style={{ color: tjLineColor(dir.line) }}>{dir.line}</span> {dir.label}
            </h1>
            <p className="text-f14 text-mute">{dir.station}역</p>
          </div>
          {waiting && !today ? <Skeleton className="mx-4 mb-4 h-20" /> : !today ? <p className="border-t border-line-soft px-4 py-4 text-f15 text-ink-2">{error ? '시간표를 불러오지 못했어요' : '시간표가 없어요'}</p> : <NextPair current={pair(left[0])} next={pair(left[1])} />}
          {today && (
            <p className="border-t border-line-soft px-4 py-3 text-f14 text-ink-2">
              {left.length ? <>오늘 막차 <b className="font-extrabold tabular-nums text-ink">{left.at(-1).time}</b> {destOf.get(left.at(-1).time)}행</> : '오늘 운행이 끝났어요'}
            </p>
          )}
        </Section>
        <Section title="전체 시간표">
          <Segmented className="mx-4 mb-3" label="요일" options={DAYS} value={day} onChange={setPicked} />
          {loading && !data && <Skeleton className="mx-4 mb-4 h-72" />}
          <Facts times={list.map((t) => t.depart_at)} />
          <TimeGrid items={list.map((t) => ({ time: t.depart_at, tag: t.destination === dests[0] ? null : t.destination.slice(0, 2) }))} now={day === running?.day_type ? table.now : null} />
          {dests.length > 1 && <p className="border-t border-line-soft px-4 py-3 text-f13 text-mute">표시가 없으면 {dests[0]}행, {dests.slice(1).map((d) => `${d.slice(0, 2)}: ${d}행`).join(', ')}</p>}
        </Section>
      </PageBody>
    </div>
  )
}
