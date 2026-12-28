import { expect, it } from 'vitest'
import { placeLabels } from './labels'

it('겹치면 왼쪽으로 옮기고 그래도 막히면 뺀다', () => {
  const at = (key, x, y) => ({ key, x, y, text: '정류장' })
  const placed = placeLabels([at('a', 200, 100), at('b', 205, 104), at('c', 203, 102)], 400)
  expect([placed.get('a'), placed.get('b'), placed.has('c')]).toEqual(['right', 'left', false])
})

it('화면 밖으로 나가는 쪽에는 놓지 않는다', () => {
  expect(placeLabels([{ key: 'a', x: 380, y: 50, text: '시흥시청역' }], 400).get('a')).toBe('left')
})

it('버스가 있는 자리를 비워 둔다', () => {
  expect(placeLabels([{ key: 'a', x: 200, y: 50, text: '이마트' }], 400, [[200, 50, 90]]).get('a')).toBe('left')
})
