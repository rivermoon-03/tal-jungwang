// 지도 이름표 배치. 글자가 겹치면 나중 것을 뺀다.
const LINE_HEIGHT = 18
const CHAR_WIDTH = 12

/**
 * items: [{ key, x, y, text }] 화면 좌표, 앞에 있을수록 먼저 자리를 잡는다.
 * blocked: [[x, y, 너비]] 버스나 핀이 이미 차지한 자리.
 * 오른쪽이 막히면 왼쪽에 놓고, 둘 다 막히면 넣지 않는다. 결과는 Map(key → 'right' | 'left').
 */
export function placeLabels(items, width, blocked = []) {
  const taken = [...blocked]
  const out = new Map()
  const free = (x, y, w) => x >= 4 && x + w <= width - 4 && !taken.some(([tx, ty, tw]) => Math.abs(ty - y) < LINE_HEIGHT && x < tx + tw && x + w > tx)
  for (const { key, x, y, text } of items) {
    const w = text.length * CHAR_WIDTH + 14
    const side = free(x + 9, y, w) ? 'right' : free(x - w - 9, y, w) ? 'left' : null
    if (!side) continue
    taken.push([side === 'right' ? x + 9 : x - w - 9, y, w])
    out.set(key, side)
  }
  return out
}
