import { describe, expect, it } from 'vitest'
import { ALL_VENUES } from '../../data/cafeteriaVenues'
import { todayHours, venueState, venuesByPlace } from './venueList'

const at = (iso) => new Date(`${iso}+09:00`)
const venue = (id) => ALL_VENUES.find((v) => v.id === id)

describe('venuesByPlace', () => {
  it('모든 매장이 장소 묶음 하나에 들어간다', () => {
    const rows = venuesByPlace(at('2026-12-29T12:00:00')).flatMap((g) => g.rows)
    expect(rows).toHaveLength(ALL_VENUES.length)
  })

  it('산학융합관 식당 두 곳이 1층에 있다', () => {
    const group = venuesByPlace(at('2026-12-29T12:00:00')).find((g) => g.building === '산학융합관')
    expect(group.floor).toBe('1층')
    expect(group.rows.map((r) => r.venue.name).sort()).toEqual(['나드리김밥', '토마토도시락'])
  })

  it('영업 중만 보면 닫힌 층은 빠진다', () => {
    const night = venuesByPlace(at('2026-12-29T23:00:00'), { onlyOpen: true })
    expect(night.flatMap((g) => g.rows.map((r) => r.venue.id))).toEqual(['gs25'])
  })
})

describe('venueState', () => {
  it('학기와 방학의 마감이 다르다', () => {
    expect(venueState(venue('hans-omelette'), at('2026-12-21T12:00:00')).label).toBe('20:00까지')
    expect(venueState(venue('hans-omelette'), at('2026-12-22T12:00:00')).label).toBe('19:00까지')
  })

  it('방학 내내 쉬는 매장은 방학 휴무로 적는다', () => {
    expect(venueState(venue('raon-restaurant'), at('2026-12-29T12:00:00')).label).toBe('방학 휴무')
  })

  it('평일 공휴일에는 공휴일 휴무 매장을 닫힌 것으로 본다', () => {
    const newYear = at('2027-01-01T12:00:00')
    expect(venueState(venue('coffee-bay'), newYear, true)).toMatchObject({ open: false, label: '공휴일 휴무' })
    expect(venueState(venue('coffee-bay'), newYear, false).open).toBe(true)
  })

  it('문을 열기 전에는 여는 시각을 적는다', () => {
    expect(venueState(venue('student-cafeteria'), at('2026-12-29T08:00:00')).label).toBe('09:00부터')
    expect(venueState(venue('student-cafeteria'), at('2026-12-29T15:00:00')).label).toBe('17:00부터')
    expect(venueState(venue('momsters'), at('2026-12-29T09:00:00')).label).toBe('10:30부터')
  })

  it('격주로 여는 주말은 확실하지 않다고 알린다', () => {
    expect(venueState(venue('new-beijing'), at('2027-01-02T12:00:00')).label).toBe('격주 운영 11:00~19:00')
  })
})

it('끼니가 나뉜 식당은 오늘 시간을 모두 적는다', () => {
  expect(todayHours(venue('student-cafeteria'), at('2026-12-29T12:00:00'))).toBe('09:00~10:00, 11:00~14:00, 17:00~18:50')
})
