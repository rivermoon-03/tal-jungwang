import { useNow } from '../../hooks/useNow'
import { useBoard } from '../../hooks/useTransit'
import { PLACES, getStop } from '../../data/stops'
import { linkProps } from '../../lib/nav'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { tjLineColor } from '../common/lineColor'
import { BackBar, Column, Empty, PageBody, Section } from '../kit/layout'
import { AcrossButton, StopHead, StopRows } from './StopCard'
import TimeGrid from './TimeGrid'
import { departuresOf } from './board'
import { nowMinutes } from './format'
import { routeHref } from './routeInfo'

/** 정류장 하나. PC 는 왼쪽에 정류장 목록을 함께 둔다. */
export default function StopPage({ stopId }) {
  const isDesktop = useIsDesktop()
  const stop = getStop(stopId)
  if (!stop) return <Empty>없는 정류장이에요</Empty>
  return (
    <div>
      <BackBar title={stop.name} />
      <PageBody columns="300px minmax(0,1fr)">
        {isDesktop && <StopList current={stopId} />}
        <Column>
          <Section>
            <StopHead stop={stop} />
            <AcrossButton stop={stop} href={(id) => `/transit/stop/${id}`} />
            <StopRows key={stopId} stop={stop} />
          </Section>
          {stop.kind === 'bus' && <StopTimetables stop={stop} />}
        </Column>
      </PageBody>
    </div>
  )
}

function StopList({ current }) {
  return (
    <Section>
      {PLACES.map((p) => (
        <div key={p.name}>
          <h2 className="px-4 pb-1 pt-4 text-f14 font-extrabold text-mute">{p.name}</h2>
          {p.stops.map(getStop).map((s) => (
            <a key={s.id} {...linkProps(`/transit/stop/${s.id}`)} aria-current={s.id === current ? 'page' : undefined} className={`block px-4 py-2 text-f15 hover:bg-surface-2 ${s.id === current ? 'bg-accent-bg font-extrabold text-ink' : 'text-ink'}`}>
              {s.kind === 'bus' ? s.toward : `${s.name}`}
              <span className="block text-f13 font-normal tabular-nums text-mute">{s.kind === 'bus' ? s.id : s.toward}</span>
            </a>
          ))}
        </div>
      ))}
    </Section>
  )
}

/** 이 정류장에서 출발하는 노선의 오늘 시간표 */
function StopTimetables({ stop }) {
  const { data } = useBoard(stop.id)
  useNow(30_000)
  const list = departuresOf(data, nowMinutes())
  if (!data) return null
  if (!list.length)
    return (
      <Section title="오늘 시간표">
        <p className="px-4 pb-5 text-f15 text-ink-2">이 정류장에서 출발하는 노선이 없어 시간표가 없어요. 노선을 누르면 지난 도착 시각을 볼 수 있어요.</p>
      </Section>
    )
  return list.map((d) => (
    <Section
      key={d.route}
      title={<span style={{ color: tjLineColor(d.route) }}>{d.route}</span>}
      sub="오늘 출발 시각"
      trailing={<a {...linkProps(routeHref(d.route, stop.id))} className="text-f14 text-ink-2">노선 보기</a>}
    >
      <TimeGrid items={d.times.map((time) => ({ time }))} now={d.now} />
    </Section>
  ))
}
