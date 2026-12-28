import { describe, it, expect } from 'vitest'
import { departures, minutesLabel, stopsLabel, groupByHour, delayVerdict, historyDelta, isSoon } from './format'

describe('minutesLabel', () => {
  it('90초 미만은 곧 도착, 그 외는 내림한 분', () => {
    expect(minutesLabel(30)).toBe('곧 도착')
    expect(minutesLabel(150)).toBe('2분')
    expect(minutesLabel(239)).toBe('3분')
    expect(minutesLabel(null)).toBe(null)
  })
  it('3분 이하만 임박', () => {
    expect(isSoon(180)).toBe(true)
    expect(isSoon(181)).toBe(false)
  })
})

it('정거장 수는 1 이상일 때만 문구가 된다', () => {
  expect(stopsLabel(0)).toBe(null)
  expect(stopsLabel(4)).toBe('4정거장 전')
})

it('groupByHour 는 시간 단위로 묶고 정렬한다', () => {
  expect(groupByHour(['18:36', '17:05', '18:00'])).toEqual([
    { hour: 17, mins: [{ min: 5, total: 1025, raw: '17:05' }] },
    { hour: 18, mins: [{ min: 36, total: 1116, raw: '18:36' }, { min: 0, total: 1080, raw: '18:00' }] },
  ])
})

describe('delayVerdict', () => {
  it('경계값', () => {
    expect(delayVerdict(2)).toBe('평소와 비슷해요')
    expect(delayVerdict(-2)).toBe('평소와 비슷해요')
    expect(delayVerdict(4)).toBe('평소보다 조금 늦어요')
    expect(delayVerdict(-5)).toBe('평소보다 조금 빨라요')
    expect(delayVerdict(6)).toBe('평소보다 많이 늦어요')
  })
})

describe('historyDelta', () => {
  const cols = [{ times: ['18:00', '18:30'] }, { times: ['18:02'] }, { times: ['20:00'] }]
  it('30분 안 짝이 2개 이상이면 중앙값', () => {
    // now 18:00 + eta 4분 = 18:04 → 차이 4, 2 → 중앙값 3
    expect(historyDelta(cols, 240, 18 * 60)).toBe(3)
  })
  it('표본이 모자라면 null', () => {
    expect(historyDelta([{ times: ['18:00'] }], 240, 18 * 60)).toBe(null)
    expect(historyDelta(cols, null, 18 * 60)).toBe(null)
  })
})

it('nearestTime 은 지금과 가장 가까운 시각을 고른다', async () => {
  const { nearestTime } = await import('./format')
  expect(nearestTime(['07:38', '07:47', '08:32', '08:57'], 8 * 60 + 33)).toBe('08:32')
  expect(nearestTime(['08:20', '08:50'], 8 * 60 + 35)).toBe('08:20')
  expect(nearestTime([], 500)).toBe(null)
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
  it('groupByHour 는 00시를 맨 뒤(24)에 둔다', () => {
    expect(groupByHour(times).map((r) => r.hour)).toEqual([7, 17, 23, 24])
  })
})
