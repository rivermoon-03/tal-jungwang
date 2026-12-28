import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { getStop } from '../../data/stops'

const api = vi.hoisted(() => ({ board: null, calendar: null }))
vi.mock('../../hooks/useTransit', () => ({
  useBoard: () => ({ data: api.board, loading: false, error: api.board ? null : new Error('down'), ageSec: 0 }),
  useShuttleCalendar: () => ({ data: api.calendar, loading: false, error: null }),
  useSubwayToday: () => ({ today: null, previous: null, loading: false, error: new Error('down') }),
  useRouteTimetableToday: () => ({ today: null, previous: null, loading: false, error: new Error('down') }),
}))

import { StopRows } from './StopCard'

const bus = (seconds, extra) => ({ seconds, stops_away: 2, crowded: 3, seats: -1, plate: '3289', ...extra })

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-28T17:20:00+09:00'), toFake: ['Date'] })
  return () => vi.useRealTimers()
})

it('도착 순서대로 노선을 보여주고 노선 화면으로 이어진다', () => {
  api.board = {
    realtime_available: true,
    routes: [
      { route_no: '20-1', destination: '정왕역', stop_seq: 137, buses: [bus(700, { crowded: 1 })] },
      { route_no: '시흥33', destination: '시흥시청역', stop_seq: 26, buses: [bus(200)] },
      { route_no: '11-A', destination: '배곧sk뷰.호반베르디움1차', stop_seq: 42, buses: [] },
      { route_no: '11-B', destination: '배곧', stop_seq: 26, buses: [bus(400)] },
    ],
    departures: [],
  }
  render(<StopRows stop={getStop('25701')} />)
  const links = screen.getAllByRole('link')
  expect(links[0]).toHaveTextContent('시흥33')
  expect(links[0]).toHaveTextContent('3분혼잡')
  expect(links[0]).toHaveAttribute('href', `/transit/bus/${encodeURIComponent('시흥33')}?stop=25701&seq=26`)
  expect(screen.getByRole('link', { name: '11-A' })).toBeInTheDocument()
  expect(screen.queryByText('11-B')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '다른 노선 1개 보기' }))
  expect(screen.getByText('11-B')).toBeInTheDocument()
})

it('좌석 수는 좌석을 세는 버스에만 적는다', () => {
  api.board = {
    realtime_available: true,
    routes: [
      { route_no: '5200', destination: '시흥우체국', stop_seq: 1, buses: [bus(200, { seats: 0 })] },
      { route_no: '6502', destination: '사당역', stop_seq: 1, buses: [bus(400, { seats: 18 })] },
      { route_no: '시흥1', destination: '거모동', stop_seq: 1, buses: [bus(600)] },
    ],
    departures: [],
  }
  render(<StopRows stop={getStop('25174')} />)
  const [full, some, city] = screen.getAllByRole('link')
  expect(full).toHaveTextContent('만석')
  expect(some).toHaveTextContent('18석')
  expect(city).toHaveTextContent('시흥1')
  expect(city).not.toHaveTextContent('석')
})

it('실시간을 못 받으면 이유를 알리고 시간표를 남긴다', () => {
  api.board = { realtime_available: false, routes: [], departures: [{ route_no: '5602', times: ['17:40', '17:58'] }] }
  render(<StopRows stop={getStop('25174')} />)
  expect(screen.getByText(/실시간 도착을 받지 못했어요/)).toBeInTheDocument()
  expect(screen.getByText('17:40')).toBeInTheDocument()
})

it('셔틀은 지금 기간의 다음 편을, 쉬는 날에는 운행이 없다고 알린다', () => {
  const entries = [{ day_type: 'weekday', direction: 1, depart_at: '17:40', note: null }]
  api.calendar = { today: '2026-12-28', day_type: 'weekday', periods: [{ id: 1, name: '2026학년도 겨울방학', start_date: '2026-12-23', end_date: '2027-02-28', priority: 1, entries }] }
  const { rerender } = render(<StopRows stop={getStop('shuttle-campus')} />)
  expect(screen.getByRole('link')).toHaveTextContent('17:40막차')
  api.calendar = { ...api.calendar, day_type: 'sunday' }
  rerender(<StopRows stop={{ ...getStop('shuttle-campus') }} />)
  expect(screen.getByRole('link')).toHaveTextContent('오늘 운행 없음')
})

it('시간표를 못 받은 것을 운행 종료로 적지 않는다', () => {
  const { unmount } = render(<StopRows stop={getStop('subway-jeongwang')} />)
  expect(screen.getByText('지하철 시간표를 불러오지 못했어요')).toBeInTheDocument()
  unmount()
  render(<StopRows stop={getStop('seoul')} />)
  expect(screen.getAllByText('확인 불가')).toHaveLength(4)
  expect(screen.queryByText('운행 종료')).toBeNull()
})
