import { expect, it } from 'vitest'
import { jamRange, roadName, speedSlots } from './road'

const p = (hour, minute, speed) => ({ hour, minute, speed })

it('서버와 같은 경계로 나눈다', () => {
  expect([17, 16.9, 10, 9.9].map(roadName)).toEqual(['원활', '서행', '서행', '정체'])
})

it('정체가 이어진 구간과 가장 느린 시각을 찾는다', () => {
  const slots = speedSlots([p(7, 30, 9), p(8, 30, 20), p(17, 0, 8.8), p(17, 30, 6.3), p(18, 0, 5.7), p(18, 30, 10.8)])
  expect(jamRange(slots)).toEqual({ from: 1020, to: 1110, low: { at: 1080, speed: 5.7 } })
})

it('막히지 않는 날은 구간이 없고 기록 없는 칸은 null 이다', () => {
  const slots = speedSlots([p(12, 0, 22)])
  expect(jamRange(slots)).toBeNull()
  expect(slots).toHaveLength(36)
  expect(slots[0].speed).toBeNull()
})
