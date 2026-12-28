// 노선 길과 정류장 순서. 파일이 커서 노선 화면을 열 때만 받는다.
const loaders = import.meta.glob('./*.json', { import: 'default' })

export const ROUTE_NOS = Object.keys(loaders).map((p) => p.slice(2, -5))

const cache = new Map()

/** { turn, stops: [[이름, 번호, 위도, 경도]], path: [가는 길, 오는 길] } */
export function loadRoute(routeNo) {
  const load = loaders[`./${routeNo}.json`]
  if (!load) return Promise.resolve(null)
  if (!cache.has(routeNo)) cache.set(routeNo, load().catch((e) => { cache.delete(routeNo); throw e }))
  return cache.get(routeNo)
}
