// 마유로 교통. 등급 기준은 서버(api/traffic.py)와 같다.
export const ROAD_DIRECTIONS = [
  { value: 'to_station', label: '정왕역 방면', short: '정왕역', desc: '한국공학대에서 정왕역', stops: ['25701', 'shuttle-campus'] },
  { value: 'to_school', label: '한국공학대 방면', short: '학교', desc: '정왕역에서 한국공학대', stops: ['shuttle-station'] },
]

const NAMES = { free: '원활', slow: '서행', jam: '정체' }
export const roadLevel = (kmh) => (kmh >= 17 ? 'free' : kmh >= 10 ? 'slow' : 'jam')
export const roadName = (kmh) => NAMES[roadLevel(kmh)]

/** /traffic 응답에서 마유로 한 방향 */
export const mayuro = (data, direction) => data?.roads?.find((r) => r.road_name === '마유로' && r.direction === direction) ?? null

export const passMinutes = (road) => Math.max(1, Math.round(road.duration_seconds / 60))

const total = (p) => p.hour * 60 + p.minute
export const slotOf = (min) => Math.floor(min / 30) * 30

/** 06시부터 24시까지 30분 칸. 기록이 없는 칸은 null */
export function speedSlots(points) {
  const by = new Map((points ?? []).map((p) => [total(p), p.speed]))
  return Array.from({ length: 36 }, (_, i) => ({ at: 360 + i * 30, speed: by.get(360 + i * 30) ?? null }))
}

/** 정체가 이어지는 가장 긴 구간과 그 안에서 가장 느린 칸 */
export function jamRange(slots) {
  let best = null
  let run = null
  for (const s of slots) {
    if (s.speed == null) continue
    if (roadLevel(s.speed) !== 'jam') {
      run = null
      continue
    }
    run = run && s.at - run.to <= 30 ? { ...run, to: s.at, low: s.speed < run.low.speed ? s : run.low } : { from: s.at, to: s.at, low: s }
    if (!best || run.to - run.from >= best.to - best.from) best = run
  }
  return best && { from: best.from, to: best.to + 30, low: best.low }
}
