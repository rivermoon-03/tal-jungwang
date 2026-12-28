import { describe, it, expect } from 'vitest'
import { departures, minutesLabel, stopsLabel } from './format'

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

describe('자정을 넘기는 시간표', () => {
  // 서버는 시각 순으로 주므로 00시대 편이 맨 앞에 온다(강남역 3400).
  const times = ['00:10', '00:30', '07:00', '17:30', '23:50']

  it('막차는 23:50 이 아니라 00:30 이다', () => {
    expect(departures(times, 17 * 60 + 20)).toMatchObject({ next: '17:30', wait: 10, last: '00:30' })
  })
  it('23:55 의 다음 차는 00:10 이다', () => {
    expect(departures(times, 23 * 60 + 55)).toMatchObject({ next: '00:10', wait: 15 })
  })
  it('자정 뒤에는 남은 심야편을, 다 끝나면 첫차를 다음으로 본다', () => {
    expect(departures(times, 15)).toMatchObject({ next: '00:30', wait: 15 })
    expect(departures(times, 40)).toMatchObject({ next: '07:00', wait: 380 })
  })
  it('빈 시간표는 모두 null', () => {
    expect(departures(undefined, 600)).toMatchObject({ next: null, wait: null, last: null })
  })
})
