import { describe, expect, it } from 'vitest'
import { directionOf, stopSeq } from '../components/transit/routeInfo'
import { ROUTE_NOS, loadRoute } from './routes'
import { PLACES, STOPS, getStop, placeOf, toStopId } from './stops'

describe('정류장 목록', () => {
  it('모든 정류장이 장소 하나에만 들어간다', () => {
    const listed = PLACES.flatMap((p) => p.stops)
    expect([...listed].sort()).toEqual(Object.keys(STOPS).sort())
    expect(new Set(listed).size).toBe(listed.length)
  })

  it('길 건너 정류장은 서로를 가리킨다', () => {
    for (const [id, s] of Object.entries(STOPS)) if (s.across) expect(STOPS[s.across].across).toBe(id)
  })

  it('적어 둔 노선이 공식 노선 정보에서도 그 정류장에 선다', async () => {
    for (const [id, s] of Object.entries(STOPS)) {
      for (const no of s.routes ?? []) {
        expect(ROUTE_NOS, no).toContain(no)
        expect(stopSeq(await loadRoute(no), id), `${id} ${no}`).toBeGreaterThan(0)
      }
    }
  })

  it('구로행 5602 는 25174 에서, 시흥터미널행은 25173 에서 탄다', async () => {
    const route = await loadRoute('5602')
    expect(directionOf(route, stopSeq(route, '25174'))).toBe(0)
    expect(directionOf(route, stopSeq(route, '25173'))).toBe(1)
  })

  it('회차 지점인 시흥시청역의 시흥33 은 학교 쪽으로 돌아오는 차다', async () => {
    const route = await loadRoute('시흥33')
    expect(stopSeq(route, '25484')).toBe(route.turn)
    expect(directionOf(route, route.turn)).toBe(1)
  })
})

it('예전 정류장 이름과 GBIS id 를 정류소 번호로 바꾼다', () => {
  expect([toStopId('이마트'), toStopId('224000639'), toStopId('25681'), toStopId('없는곳')]).toEqual(['25173', '25701', '25681', null])
})

it('모르는 정류장은 null 이고 장소는 첫 장소로 떨어진다', () => {
  expect(getStop('없음')).toBeNull()
  expect(placeOf('없음')).toBe('한국공학대')
})
