import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BusRoutePage from './BusRoutePage'

const byRoute = vi.fn()
vi.mock('../../hooks/useBus', () => ({
  useBusTimetableByRoute: (...args) => byRoute(...args),
  useBusArrivals: () => ({ data: null, loading: false }),
  useBusHistoryPreview: () => ({ data: null, loading: false }),
}))

describe('BusRoutePage 시간표', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-01T10:00:00+09:00')) // 금요일이자 신정
    byRoute.mockImplementation((route, { date, scheduleType } = {}) => ({
      data: route ? { schedule_type: date ? 'sunday' : scheduleType, times: ['12:00'] } : null,
      loading: false,
      error: null,
    }))
  })
  afterEach(() => vi.useRealTimers())

  it('평일 공휴일에는 서버가 정한 휴일 탭을 고른다', () => {
    render(<BusRoutePage route="3400" view="timetable" />)
    expect(byRoute).toHaveBeenCalledWith('3400', expect.objectContaining({ date: '2027-01-01' }))
    expect(screen.getByRole('tab', { name: '일, 공휴일' })).toHaveAttribute('aria-selected', 'true')
  })

  it('요일 탭을 누르면 그 시간표를 묻는다', () => {
    render(<BusRoutePage route="3400" view="timetable" />)
    fireEvent.click(screen.getByRole('tab', { name: '평일' }))
    expect(byRoute).toHaveBeenCalledWith('3400', expect.objectContaining({ scheduleType: 'weekday' }))
    expect(screen.getByRole('tab', { name: '평일' })).toHaveAttribute('aria-selected', 'true')
  })
})
