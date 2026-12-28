import { describe, expect, it } from 'vitest'
import { currentPeriod, entriesAt, hourRows, periodGroups, specialNotes } from './shuttleCalendar'

const onDemand = (...times) => times.map((time) => ({ time, note: '수시운행' }))

describe('hourRows', () => {
  it('여러 시간에 걸친 수시운행을 시작과 끝 줄에 나눠 적는다', () => {
    const rows = hourRows([...onDemand('08:40', '08:50', '09:00', '09:50', '10:00'), { time: '10:10' }])
    expect(rows.map((r) => r.spans)).toEqual([['08:40부터 수시운행'], ['수시운행'], ['10:00까지 수시운행']])
    expect(rows[2].times.map((t) => t.time)).toEqual(['10:10'])
  })

  it('한 시간 안에서 끝나면 범위로, 한 편이면 시각 하나로 적는다', () => {
    expect(hourRows(onDemand('18:00', '18:20'))[0].spans).toEqual(['18:00~18:20 수시운행'])
    expect(hourRows(onDemand('18:00'))[0].spans).toEqual(['18:00 수시운행'])
  })

  it('사이에 정해진 편이 끼면 다른 구간으로 본다', () => {
    const rows = hourRows([...onDemand('09:00', '09:10'), { time: '09:30' }, ...onDemand('09:40', '09:50')])
    expect(rows[0].spans).toEqual(['09:00~09:10 수시운행', '09:40~09:50 수시운행'])
  })

  it('00시대 편을 맨 뒤에 두고 회차편을 표시한다', () => {
    const rows = hourRows([{ time: '00:10' }, { time: '17:08', note: '회차편 · 학교 17:00 출발' }])
    expect(rows.map((r) => r.hour)).toEqual([17, 24])
    expect(rows[0].times[0].tag).toBe('회')
  })
})

const calendar = {
  today: '2026-12-29',
  periods: [
    { id: 1, name: '2026학년도 겨울방학', start_date: '2026-12-23', end_date: '2027-02-28', priority: 110, entries: [] },
    { id: 2, name: '2026학년도 2학기', start_date: '2026-09-01', end_date: '2026-12-31', priority: 100, entries: [] },
    { id: 3, name: '여름방학 · 계절학기(단축근무)', start_date: '2026-07-01', end_date: '2026-07-13', priority: 110, entries: [] },
  ],
}

describe('기간', () => {
  it('겹치면 priority 가 높은 기간을 지금 기간으로 본다', () => {
    expect(currentPeriod(calendar).id).toBe(1)
  })

  it('지금 기간의 묶음을 맨 앞에 두고 계절학기는 여름방학에 넣는다', () => {
    const groups = periodGroups(calendar)
    expect(groups.map((g) => g.key)).toEqual(['겨울방학', '학기', '여름방학'])
    expect(groups[2].periods[0].short).toBe('계절학기 단축근무')
  })
})

it('회차, 수시운행, 막차가 아닌 비고만 따로 적는다', () => {
  const notes = ['회차편 · 학교 18:00 출발', '막차', '정왕역 09:00 출발 · 서문 경유'].map((note, i) => ({ depart_at: `09:0${i}`, note }))
  expect(specialNotes(notes)).toEqual([{ time: '09:02', note: '정왕역 09:00 출발, 서문 경유' }])
})

it('제2캠행은 승차장에 따라 정왕역 출발 편을 나눈다', () => {
  const entries = [{ depart_at: '09:00', note: '정왕역 09:00 출발 (서문 경유)' }, { depart_at: '11:40', note: null }]
  const at = (stop) => entriesAt(stop, entries).map((e) => e.depart_at)
  expect(at({ direction: 2 })).toEqual(['11:40'])
  expect(at({ direction: 2, fromStation: true })).toEqual(['09:00'])
  expect(entriesAt({ direction: 3 }, [{ depart_at: '15:10', note: '정왕역 도착' }])).toHaveLength(1)
})
