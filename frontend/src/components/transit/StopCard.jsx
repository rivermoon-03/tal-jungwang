import { useState } from 'react'
import { ChevronRight, Star } from 'lucide-react'
import useAppStore from '../../stores/useAppStore'
import { useBoard, useRouteTimetableToday, useShuttleCalendar, useSubwayToday } from '../../hooks/useTransit'
import { useNow } from '../../hooks/useNow'
import { arsLabel, getStop } from '../../data/stops'
import { ROUTE_NOS } from '../../data/routes'
import { linkProps } from '../../lib/nav'
import { tjLineColor } from '../common/lineColor'
import { Skeleton } from '../kit/bits'
import { buildBoard } from './board'
import { DEPARTING_LABEL, nowMinutes, pickTable, upcoming } from './format'
import { routeHref, routeKind } from './routeInfo'
import { SHUTTLE_DIRECTIONS, currentPeriod, entriesAt, entriesOf } from './shuttleCalendar'
import { SUBWAY_LINES } from './subwayConfig'

export function StopHead({ stop, trailing }) {
  const on = useAppStore((s) => (s.favorites?.stations ?? []).includes(stop.id))
  const toggle = useAppStore((s) => s.toggleFavoriteStation)
  return (
    <div className="flex items-center gap-1 px-4 pb-2 pt-3.5">
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-f18 font-extrabold text-ink">{stop.name}</h2>
        <p className="text-f14 text-mute">
          {arsLabel(stop.id) && <span className="mr-1.5 tabular-nums">{stop.id}</span>}
          {stop.toward}
        </p>
      </div>
      <button type="button" aria-pressed={on} aria-label={`${stop.name} ${arsLabel(stop.id) ?? stop.toward} 즐겨찾기`} onClick={() => toggle(stop.id)} className="grid h-11 w-11 flex-none place-items-center">
        <Star size={20} className={on ? 'fill-[#f4b63f] text-[#f4b63f]' : 'text-mute-2'} aria-hidden="true" />
      </button>
      {trailing}
    </div>
  )
}

/** 정류장 종류에 맞는 도착 줄 */
export function StopRows({ stop, limit }) {
  if (stop.kind === 'shuttle') return <ShuttleRow stop={stop} />
  if (stop.kind === 'subway') return <SubwayRows stop={stop} />
  if (stop.kind === 'departures') return <DepartureRows stop={stop} />
  return <BusRows stop={stop} limit={limit} />
}

function Row({ href, no, color, kind, desc, main, soon, sub, muted }) {
  return (
    <a {...linkProps(href)} className="flex min-h-[62px] items-center gap-2 border-t border-line-soft py-2.5 pl-4 pr-2.5 active:bg-surface-2 md:hover:bg-surface-2">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <b className="text-f17 font-extrabold" style={{ color }}>{no}</b>
          {kind && <span className="rounded-[3px] border px-1 text-f12 font-extrabold leading-[1.35]" style={{ color, borderColor: color }}>{kind}</span>}
        </span>
        <span className="block truncate text-f14 text-mute">{desc}</span>
      </span>
      <span className="flex-none text-right tabular-nums">
        <b className={`block whitespace-nowrap text-f17 font-extrabold ${muted ? 'text-mute' : soon ? 'text-imminent' : 'text-ink'}`}>{main}</b>
        <span className="block whitespace-nowrap text-f14 text-mute">{sub}</span>
      </span>
      <ChevronRight size={16} className="flex-none text-mute-2" aria-hidden="true" />
    </a>
  )
}

function RowSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3 px-4 py-3" role="status" aria-label="도착 정보를 불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
  )
}

const seatText = (n) => (n == null || n < 0 ? null : n === 0 ? '만석' : `${n}석`)

function BusRows({ stop, limit }) {
  const [showOthers, setShowOthers] = useState(false)
  const { data, loading, ageSec } = useBoard(stop.id)
  if (loading && !data) return <RowSkeleton />

  const { down, rows, quiet, others } = buildBoard(data, { nowMin: nowMinutes(), ageSec, known: ROUTE_NOS, fallbackRoutes: stop.routes })
  const shown = limit ? rows.slice(0, limit) : rows
  return (
    <div>
      {down && <p className="border-t border-line-soft px-4 py-2.5 text-f14 text-ink-2">실시간 도착을 받지 못했어요. 시간표만 보여줘요.</p>}
      {shown.map((r) => (
        <Row
          key={r.key}
          href={routeHref(r.route, stop.id, r.seq)}
          no={r.route}
          color={tjLineColor(r.route)}
          kind={routeKind(r.route)}
          desc={[r.dest && `${r.dest}행`, r.kind === 'live' ? r.position : '시간표', seatText(r.seats)].filter(Boolean).join(', ')}
          main={
            <>
              {r.main}
              {r.crowded >= 3 && <span className="ml-1 text-f13">혼잡</span>}
            </>
          }
          soon={r.soon}
          muted={r.kind === 'ended'}
          sub={r.next ?? ' '}
        />
      ))}
      {!shown.length && !down && <p className="border-t border-line-soft px-4 py-4 text-f15 text-ink-2">지금 오는 버스가 없어요</p>}
      {limit && rows.length > limit ? (
        <a {...linkProps(`/transit/stop/${stop.id}`)} className="flex h-11 items-center justify-center gap-1 border-t border-line-soft text-f14 text-ink-2">
          노선 {rows.length - limit}개 더보기
          <ChevronRight size={15} aria-hidden="true" />
        </a>
      ) : (
        <>
          {quiet.length > 0 && <QuietRoutes stop={stop} rows={quiet} />}
          {others.length > 0 && (
            <button type="button" aria-expanded={showOthers} onClick={() => setShowOthers((v) => !v)} className="h-11 w-full border-t border-line-soft px-4 text-left text-f14 text-ink-2">
              다른 노선 {others.length}개 {showOthers ? '접기' : '보기'}
            </button>
          )}
          {showOthers &&
            others.map((r) => (
              <p key={r.key} className="flex items-center gap-2 border-t border-line-soft px-4 py-2.5 text-f15">
                <b className="font-extrabold text-ink">{r.route}</b>
                <span className="min-w-0 flex-1 truncate text-f14 text-mute">{r.dest}행</span>
                <span className="tabular-nums text-ink">{r.main}</span>
              </p>
            ))}
        </>
      )}
    </div>
  )
}

/** 지금 오는 차가 없는 노선. 노선 화면에서 지난 기록은 볼 수 있으므로 링크로 둔다. */
function QuietRoutes({ stop, rows }) {
  return (
    <div className="flex flex-wrap items-center gap-x-1 border-t border-line-soft px-4 py-1 text-f14 text-mute">
      <span className="mr-1">도착 정보 없음</span>
      {rows.map((r) => (
        <a key={r.key} {...linkProps(routeHref(r.route, stop.id, r.seq))} className="inline-flex min-h-9 items-center px-1 text-ink-2 underline decoration-line-strong underline-offset-4">
          {r.route}
        </a>
      ))}
    </div>
  )
}

function ShuttleRow({ stop }) {
  const { data, loading, error } = useShuttleCalendar()
  useNow(30_000)
  if (loading && !data) return <RowSkeleton rows={1} />
  const dir = SHUTTLE_DIRECTIONS.find((d) => d.value === stop.direction)
  const today = entriesAt(stop, entriesOf(currentPeriod(data), stop.direction, data?.day_type))
  const [cur, next] = upcoming(today.map((e) => e.depart_at), nowMinutes())
  const main = cur ? (cur.wait === 0 ? '지금 출발' : cur.time) : error && !data ? '확인 불가' : today.length ? '운행 종료' : '오늘 운행 없음'
  return (
    <Row
      href={`/transit/shuttle?dir=${stop.direction}`}
      no="셔틀"
      color={tjLineColor('셔틀')}
      kind="학교"
      desc={`${dir.label}, 시간표`}
      main={main}
      soon={cur?.wait < 4}
      muted={!cur}
      sub={cur ? (next?.time ?? '막차') : ' '}
    />
  )
}

function SubwayRows({ stop }) {
  const { today, previous, loading, error } = useSubwayToday()
  useNow(30_000)
  if (loading && !today) return <RowSkeleton rows={2} />
  if (error && !today) return <p className="border-t border-line-soft px-4 py-4 text-f15 text-ink-2">지하철 시간표를 불러오지 못했어요</p>
  return SUBWAY_LINES[stop.station].map(({ line, dirs }) => (
    <div key={line} className="border-t border-line-soft">
      <p className="px-4 pt-3 text-f14 font-extrabold" style={{ color: tjLineColor(line) }}>{line}</p>
      <div className="grid grid-cols-2 divide-x divide-line-soft">
        {dirs.map((d) => {
          const timesOf = (table) => table?.[d.key]?.map((t) => t.depart_at)
          const table = pickTable(timesOf(today), timesOf(previous), nowMinutes())
          const list = upcoming(table.times, table.now)
          return (
            <a key={d.key} {...linkProps(`/transit/subway?key=${d.key}`)} className="block px-4 pb-3 pt-1 active:bg-surface-2 md:hover:bg-surface-2">
              <span className="block text-f14 text-ink-2">{d.label}</span>
              {list.length === 0 && <b className="text-f16 text-mute">운행 종료</b>}
              {list.map((t, i) => (
                <span key={t.time} className="flex items-baseline gap-2 tabular-nums">
                  <b className={i === 0 ? `text-f17 font-extrabold ${t.wait < 4 ? 'text-imminent' : 'text-ink'}` : 'text-f15 font-normal text-ink-2'}>{t.wait === 0 ? DEPARTING_LABEL : `${t.wait}분`}</b>
                  <span className="text-f13 text-mute">{t.time}</span>
                </span>
              ))}
            </a>
          )
        })}
      </div>
    </div>
  ))
}

function DepartureRows({ stop }) {
  return stop.departures.map((d) => <DepartureRow key={d.route} stop={stop} {...d} />)
}

function DepartureRow({ route, from }) {
  const { today, previous, loading, error } = useRouteTimetableToday(route, '등교')
  useNow(30_000)
  const table = pickTable(today?.times, previous?.times, nowMinutes())
  const [cur, next] = upcoming(table.times, table.now)
  return (
    <Row
      href={routeHref(route, 'seoul')}
      no={route}
      color={tjLineColor(route)}
      kind={routeKind(route)}
      desc={`${from} 출발, 시간표`}
      main={loading && !today ? ' ' : cur ? (cur.wait === 0 ? '지금 출발' : cur.time) : error && !today ? '확인 불가' : '운행 종료'}
      soon={cur?.wait < 4}
      muted={!cur}
      sub={cur ? (next?.time ?? '막차') : ' '}
    />
  )
}

/** 길 건너 같은 이름의 정류장으로 가는 버튼 */
export function AcrossButton({ stop, onPick, href }) {
  const other = stop.across && getStop(stop.across)
  if (!other) return null
  const props = href ? linkProps(href(other.id)) : { onClick: () => onPick(other.id), type: 'button' }
  const Tag = href ? 'a' : 'button'
  return (
    <Tag {...props} className="mx-4 mb-3 flex min-h-11 w-[calc(100%-32px)] items-center gap-2 rounded-lg bg-surface-3 px-3 text-left text-f14 text-ink-2">
      <span className="flex-none">길 건너 정류장</span>
      <b className="flex-none font-extrabold tabular-nums text-ink">{other.id}</b>
      <span className="min-w-0 flex-1 truncate">{other.toward}</span>
      <ChevronRight size={16} className="flex-none text-mute" aria-hidden="true" />
    </Tag>
  )
}
