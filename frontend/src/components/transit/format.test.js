import { describe, it, expect } from 'vitest'
import { minutesLabel, pickTable, stopsLabel, upcoming, waitLabel } from './format'

describe('minutesLabel', () => {
  it('90초 미만은 곧 도착, 그 외는 내림한 분', () => {
    expect(minutesLabel(30)).toBe('곧 도착')
    expect(minutesLabel(150)).toBe('2분')
    expect(minutesLabel(239)).toBe('3분')
    expect(minutesLabel(null)).toBe(null)
  })
})

it('정거장 수는 1 이상일 때만 문구가 된다', () => {
  expect(stopsLabel(0)).toBe(null)
  expect(stopsLabel(4)).toBe('4정거장 전')
})

it('기다리는 시간이 길면 시간으로 나눠 적는다', () => {
  expect([5, 60, 306].map(waitLabel)).toEqual(['5분 뒤', '1시간 뒤', '5시간 6분 뒤'])
})

describe('자정 전후의 시간표', () => {
  const at = (h, m = 0) => h * 60 + m
  const friday = ['05:16', '23:50', '00:28']
  const saturday = ['06:14', '23:40', '00:01']
  const next = (today, previous, now) => {
    const picked = pickTable(today, previous, now)
    return upcoming(picked.times, picked.now)[0]
  }

  it('23:55 의 다음 차는 같은 표의 00:28 이다', () => {
    expect(next(friday, null, at(23, 55))).toEqual({ time: '00:28', wait: 33 })
  })

  it('토요일 00:10 에는 금요일 표의 막차를 찾는다', () => {
    expect(next(saturday, friday, at(0, 10))).toEqual({ time: '00:28', wait: 18 })
  })

  it('금요일 막차가 떠난 뒤에는 토요일 첫차를 찾고 토요일 밤의 막차로 착각하지 않는다', () => {
    expect(next(['06:14', '00:40'], friday, at(0, 30))).toEqual({ time: '06:14', wait: at(5, 44) })
  })

  it('낮에는 전날 표를 보지 않는다', () => {
    expect(pickTable(saturday, friday, at(12)).times).toBe(saturday)
  })

  it('빈 시간표는 남은 편이 없다', () => {
    expect(next([], null, at(12))).toBeUndefined()
    expect(next(undefined, undefined, at(1))).toBeUndefined()
  })
})
