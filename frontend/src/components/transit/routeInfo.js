// 노선의 종류. 색은 common/lineColor.js 가 정한다.
const EXPRESS = new Set(['3400', '3401', '5200', '6502'])

/** 출발 시간표가 있는 노선의 기점. [가는 길, 오는 길] */
export const ORIGIN = {
  3400: ['시흥터미널', '강남역'],
  3401: ['이마트', '석수역'],
  5602: ['이마트 25174', '구로디지털단지역'],
  6502: ['이마트', '사당역'],
}

export const routeKind = (routeNo) => (EXPRESS.has(routeNo) ? '직행' : '일반')

export const routeHref = (routeNo, stopId, seq) => {
  const q = new URLSearchParams()
  if (stopId) q.set('stop', stopId)
  if (seq) q.set('seq', seq)
  const qs = q.toString()
  return `/transit/bus/${encodeURIComponent(routeNo)}${qs ? `?${qs}` : ''}`
}

/** 이 정류장이 노선의 몇 번째인지. 같은 정류장을 두 번 지나면 seq 로 구분한다. */
export function stopSeq(route, stopId, seq) {
  const hits = route.stops.flatMap(([, ars], i) => (ars && ars === stopId ? [i + 1] : []))
  // 서울 정류장은 노선 정보에 번호가 없다.
  if (!hits.length && stopId === '22851') {
    const i = route.stops.findIndex(([name]) => name === '사당역14번출구')
    return i < 0 ? null : i + 1
  }
  return hits.includes(seq) ? seq : (hits[0] ?? null)
}

/** 0 은 회차 지점까지 가는 길, 1 은 돌아오는 길. 회차 지점에서 타면 돌아오는 차다. */
export const directionOf = (route, seq) => (seq >= route.turn ? 1 : 0)

export const seqRange = (route, dir) => (dir === 0 ? [1, route.turn] : [route.turn, route.stops.length])

/** 서지 않고 지나가는 지점 */
export const isPassing = (name) => /\((경유|미정차)\)/.test(name)
