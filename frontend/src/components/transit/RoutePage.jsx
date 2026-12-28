import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { BusFront } from 'lucide-react'
import { useBoard, useLiveBuses, useRouteTimetableToday } from '../../hooks/useTransit'
import { STOPS, arsLabel, getStop } from '../../data/stops'
import { ROUTE_NOS, loadRoute } from '../../data/routes'
import { linkProps } from '../../lib/nav'
import MapBoundary from '../map/MapBoundary'
import { routeMapColor } from '../map/colors'
import { tjLineColor } from '../common/lineColor'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import { BackBar, Empty, LinkRow, TabBar } from '../kit/layout'
import Crowd from './Crowd'
import { NextPair } from './Facts'
import RouteLog from './RouteLog'
import RouteStats from './RouteStats'
import RouteTimetable from './RouteTimetable'
import { buildBoard, destLabel, hhmm } from './board'
import { nowMinutes, pickTable, upcoming, waitLabel } from './format'
import { ORIGIN, directionOf, isPassing, routeHref, routeKind, seqRange, stopSeq } from './routeInfo'

const RouteMap = lazy(() => import('../map/RouteMap'))
const MAP_SIZE = 'h-[42dvh] min-h-[280px] md:order-2 md:h-auto md:flex-1'

const TABS = ['노선', '시간표', '지난 버스', '통계'].map((label, value) => ({ label, value }))
const NO_BUSES = []

function useRouteData(routeNo) {
  const [state, setState] = useState({ routeNo: null, route: null, failed: false })
  useEffect(() => {
    let alive = true
    loadRoute(routeNo)
      .then((route) => alive && setState({ routeNo, route, failed: !route }))
      .catch(() => alive && setState({ routeNo, route: null, failed: true }))
    return () => {
      alive = false
    }
  }, [routeNo])
  return state.routeNo === routeNo ? state : { route: null, failed: false }
}

/** 노선 화면. 지도에 길과 정류장, 지금 버스를 그리고 시간표와 지난 기록을 탭으로 둔다. */
export default function RoutePage({ routeNo, stopId, seq: wantedSeq }) {
  const { route, failed } = useRouteData(routeNo)
  if (failed || !ROUTE_NOS.includes(routeNo)) {
    return (
      <div>
        <BackBar title={routeNo} />
        <Empty>이 노선은 아직 볼 수 없어요</Empty>
      </div>
    )
  }
  if (!route) return <Skeleton className="m-4 h-72" />
  return <RouteView key={`${routeNo}${stopId}${wantedSeq}`} routeNo={routeNo} route={route} stopId={stopId} wantedSeq={wantedSeq} />
}

function RouteView({ routeNo, route, stopId, wantedSeq }) {
  const stop = getStop(stopId)
  const seq = stop ? stopSeq(route, stopId, wantedSeq) : null
  // 서울 출발 시간표에서 들어오면 돌아오는 길을 먼저 보여준다.
  const [dir, setDir] = useState(seq ? directionOf(route, seq) : stopId === 'seoul' ? 1 : 0)
  const [tab, setTab] = useState(0)
  const [focus, setFocus] = useState(null)
  const live = useLiveBuses(routeNo)
  const buses = live.data?.buses ?? NO_BUSES
  const side = seq ? directionOf(route, seq) : dir
  const ends = [destLabel(route.stops[route.turn - 1][0]), destLabel(route.stops.at(-1)[0])]
  const title = `${ends[side]}행`

  return (
    <div className="flex flex-col md:absolute md:inset-0">
      <BackBar title={stop?.name ?? '노선'} />
      <div className="md:flex md:min-h-0 md:flex-1">
        <MapBoundary className={MAP_SIZE}>
          <Suspense fallback={<div className={`bg-surface-3 ${MAP_SIZE}`} />}>
            <RouteMap routeNo={routeNo} route={route} dir={dir} seq={seq} buses={buses} focus={focus} className={MAP_SIZE} />
          </Suspense>
        </MapBoundary>
        <div className="md:order-1 md:w-[400px] md:flex-none md:overflow-y-auto md:border-r md:border-line">
          <Header routeNo={routeNo} stop={stop} seq={seq} side={side} title={title} />
          <div className="mt-2 bg-surface">
            <TabBar label="노선 정보" fill options={TABS} value={tab} onChange={setTab} />
            {tab === 0 && (
              <StopList
                routeNo={routeNo}
                route={route}
                dir={dir}
                seq={seq}
                ends={ends}
                live={live}
                buses={buses}
                onDir={setDir}
                onPick={(n) => setFocus({ seq: n, at: Date.now() })}
              />
            )}
            {tab === 1 && <RouteTimetable routeNo={routeNo} outbound={side === 0} />}
            {tab === 2 && <RouteLog routeNo={routeNo} stopId={logStop(routeNo, route, stopId, side)} />}
            {tab === 3 && <RouteStats routeNo={routeNo} stopId={logStop(routeNo, route, stopId, side)} />}
          </div>
          <OtherStops routeNo={routeNo} route={route} stopId={stopId} />
        </div>
      </div>
    </div>
  )
}

// 도착을 기록하는 정류장. 보고 있는 정류장에 기록이 없으면 같은 방향의 다른 정류장 것을 보여준다.
const LOGGED = { 25701: ['시흥33', '20-1', '11-A'], 25173: ['시흥1', '99-2', '5200', '3400', '3401', '6502', '5602'], 25854: ['3400', '5200', '99-2'], 25484: ['시흥33', '3401', '5602'] }

function logStop(routeNo, route, stopId, side) {
  if (LOGGED[stopId]?.includes(routeNo)) return stopId
  return Object.keys(LOGGED).find((id) => LOGGED[id].includes(routeNo) && directionOf(route, stopSeq(route, id)) === side) ?? null
}

function Header({ routeNo, stop, seq, side, title }) {
  const bus = stop?.kind === 'bus'
  const { data, ageSec, loading } = useBoard(bus ? stop.id : null)
  const now = nowMinutes()
  const board = bus ? buildBoard(data, { nowMin: now, ageSec, known: ROUTE_NOS, fallbackRoutes: stop.routes }) : null
  const mine = [...(board?.rows ?? []), ...(board?.quiet ?? [])].filter((r) => r.route === routeNo)
  const row = mine.find((r) => r.seq === seq) ?? mine[0]
  return (
    <section className="bg-surface">
      <div className="px-4 pb-3 pt-4">
        <h1 className="text-f18 font-extrabold text-ink">
          <span style={{ color: tjLineColor(routeNo) }}>{routeNo}</span> {title}
        </h1>
        <p className="text-f14 text-mute">{[routeKind(routeNo) === '직행' ? '직행좌석' : '일반버스', stop && [stop.name, arsLabel(stop.id)].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</p>
      </div>
      {bus && loading && !data ? <Skeleton className="mx-4 mb-4 h-20" /> : row && row.kind !== 'none' ? <Arrivals row={row} now={now} /> : ORIGIN[routeNo] ? <OriginDepartures routeNo={routeNo} side={side} now={now} /> : bus && <p className="border-t border-line-soft px-4 py-4 text-f15 text-ink-2">지금 오는 버스를 찾지 못했어요</p>}
    </section>
  )
}

/** 이 정류장의 도착 정보가 없을 때는 기점에서 떠나는 시각을 대신 보여준다. */
function OriginDepartures({ routeNo, side, now }) {
  const { today, previous, loading, error } = useRouteTimetableToday(routeNo, side === 0 ? '하교' : '등교')
  if (loading && !today) return <Skeleton className="mx-4 mb-4 h-20" />
  if (error && !today) return <p className="border-t border-line-soft px-4 py-4 text-f15 text-ink-2">도착 정보와 시간표를 불러오지 못했어요</p>
  const table = pickTable(today?.times, previous?.times, now)
  const pair = upcoming(table.times, table.now).map((t) => ({ main: t.wait === 0 ? '지금 출발' : t.time, sub: `${ORIGIN[routeNo][side]} 출발 시간표`, soon: false }))
  if (!pair.length) return <NextPair current={{ main: '운행 종료', sub: '오늘 막차가 지났어요' }} />
  return <NextPair current={pair[0]} next={pair[1]} />
}

function Arrivals({ row, now }) {
  if (row.kind !== 'live') {
    const ended = row.kind === 'ended'
    return <NextPair current={ended ? { main: '운행 종료', sub: '오늘 막차가 지났어요' } : { main: row.main, sub: row.wait ? `${waitLabel(row.wait)}, 시간표` : '시간표', soon: row.soon }} next={!ended && row.next !== '막차' ? { main: row.next, sub: '시간표' } : null} />
  }
  const [cur, next] = row.buses
  const show = (b, main, soon) => b && { main, soon, sub: [`${hhmm(now + Math.floor(b.seconds / 60))} 도착`, b.stops_away && `${b.stops_away}정거장 전`].filter(Boolean).join(', ') }
  const gap = next && Math.round((next.seconds - cur.seconds) / 60)
  return (
    <>
      <NextPair current={show(cur, row.main, row.soon)} next={show(next, row.next)} />
      <p className="flex items-center gap-1.5 border-t border-line-soft px-4 py-3 text-f14 text-ink-2">
        이번 차 {cur.plate && <span className="tabular-nums">{cur.plate}</span>}
        <Crowd level={cur.crowded} />
        {cur.seats >= 0 && <span>{cur.seats === 0 ? '만석' : `${cur.seats}석 남음`}</span>}
        {gap > 0 && (
          <span className="ml-auto">
            놓치면 <b className="font-extrabold text-ink">{gap}분</b> 더
          </span>
        )}
      </p>
    </>
  )
}

function StopList({ routeNo, route, dir, seq, ends, live, buses, onDir, onPick }) {
  const [first, last] = seqRange(route, dir)
  const mine = seq >= first && seq <= last ? seq : null
  const [all, setAll] = useState({ before: false, after: false })
  const at = useMemo(() => new Map(buses.map((b) => [b.seq, buses.filter((x) => x.seq === b.seq)])), [buses])
  // 내 정류장 앞은 다가오는 첫 버스까지, 뒤는 몇 개만 먼저 보여준다.
  const nearest = mine && Math.max(...buses.filter((b) => b.seq <= mine && b.seq >= first).map((b) => b.seq), first)
  const from = all.before || !mine ? first : Math.max(first, Math.min(mine - 4, nearest - 1))
  const to = all.after ? last : Math.min(last, mine ? mine + 7 : first + 13)
  const color = routeMapColor(routeNo)
  const more = 'h-11 w-full bg-surface-2 text-center text-f14 text-ink-2'
  const status = live.loading && !live.data ? '버스 위치를 불러오는 중이에요' : live.error || live.data?.available === false ? '지금은 버스 위치를 받지 못했어요' : buses.length ? `운행 중인 버스 ${buses.length}대` : '지금 운행 중인 버스가 없어요'

  return (
    <div className="pt-3" style={{ '--rc': color }}>
      <Segmented className="mx-4" label="방면" options={ends.map((e, i) => ({ value: i, label: `${e} 방면` }))} value={dir} onChange={(d) => { onDir(d); setAll({ before: false, after: false }) }} />
      <p className="px-4 py-3 text-f13 text-mute" aria-live="polite">{status}</p>
      {from > first && <button type="button" className={more} onClick={() => setAll((v) => ({ ...v, before: true }))}>앞 정류장 {from - first}개 더보기</button>}
      <ol>
        {route.stops.slice(from - 1, to).map(([name, ars], i) => {
          const n = from + i
          const here = at.get(n)
          if (isPassing(name) && !here) return null
          const on = n === mine
          return (
            <li key={n} className={`relative flex min-h-[50px] items-center pl-[46px] ${on ? 'bg-accent-bg' : ''}`}>
              <span aria-hidden="true" className="absolute inset-y-0 left-[25px] w-1 bg-[var(--rc)]" />
              <span aria-hidden="true" className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-white ${on ? 'left-[18px] h-[18px] w-[18px] border-[4px] border-accent' : 'left-[21px] h-3 w-3 border-[2.5px] border-[var(--rc)]'}`} />
              <button type="button" onClick={() => onPick(n)} className="min-w-0 flex-1 py-1.5 pr-2 text-left">
                <span className={`block truncate text-f15 text-ink ${on ? 'font-extrabold' : ''}`}>
                  {name}
                  {on && <span className="ml-1.5 text-f12 text-accent-ink">타는 곳</span>}
                </span>
                {ars && <span className="block text-f12 tabular-nums text-mute">{ars}</span>}
              </button>
              {here && (
                <>
                  <span aria-hidden="true" className="absolute left-[14px] top-1/2 grid h-[26px] w-[26px] -translate-y-1/2 place-items-center rounded-full bg-[var(--rc)] text-white ring-2 ring-surface">
                    <BusFront size={15} strokeWidth={2.4} />
                  </span>
                  <span className="flex flex-none flex-col items-end gap-0.5 pr-3.5 text-f13 tabular-nums text-ink">
                    {here.map((b) => (
                      <span key={b.plate} className="flex items-center gap-1.5">
                        <b className="font-extrabold">{b.plate}</b>
                        <Crowd level={b.crowded} />
                      </span>
                    ))}
                  </span>
                </>
              )}
            </li>
          )
        })}
      </ol>
      {to < last && <button type="button" className={more} onClick={() => setAll((v) => ({ ...v, after: true }))}>뒤 정류장 {last - to}개 더보기</button>}
    </div>
  )
}

function OtherStops({ routeNo, route, stopId }) {
  const others = Object.keys(STOPS).filter((id) => id !== stopId && STOPS[id].routes?.includes(routeNo))
  if (!others.length) return null
  return (
    <section className="mt-2 bg-surface pb-2">
      <h2 className="px-4 pb-1 pt-4 text-f17 font-extrabold text-ink">다른 정류장에서 타기</h2>
      {others.map((id) => {
        const n = stopSeq(route, id)
        const end = route.stops[(directionOf(route, n) === 0 ? route.turn : route.stops.length) - 1][0]
        return (
          <LinkRow key={id} as="a" {...linkProps(routeHref(routeNo, id, n))} title={<><b className="font-extrabold">{STOPS[id].name}</b> <span className="tabular-nums">{arsLabel(id)}</span></>} desc={`${destLabel(end)}행`} />
        )
      })}
    </section>
  )
}
