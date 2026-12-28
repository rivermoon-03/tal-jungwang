import { serviceMinutes } from './format'

export const ON_DEMAND = '수시운행'

export const SHUTTLE_DIRECTIONS = [
  { value: 1, label: '정왕역행', from: '본캠에서 정왕역', stop: 'shuttle-campus', road: 'to_station' },
  { value: 0, label: '본캠행', from: '정왕역에서 본캠', stop: 'shuttle-station', road: 'to_school', spot: '정왕역 1번 출구 쪽 승차장. 17시부터는 파리바게뜨 건너편에서 도착한 버스를 타요' },
  { value: 2, label: '제2캠퍼스행', from: '본캠에서 제2캠퍼스', stop: 'shuttle-campus2', spot: '산학융합관 앞. 정왕역에서 출발하는 편은 꽃집 앞' },
  { value: 3, label: '제2캠 출발', from: '제2캠퍼스에서 본캠, 정왕역', spot: '제2캠퍼스 정문. 정왕역과 본캠 방향이 같은 자리예요' },
]

const GROUPS = [
  { key: '학기', test: (n) => /학기$/.test(n) },
  { key: '겨울방학', test: (n) => n.includes('겨울방학') },
  { key: '여름방학', test: (n) => n.includes('여름방학') },
]

const shortName = (name) =>
  name.replace(/^\d+학년도\s*/, '').replace(/^(여름|겨울)방학\s*·\s*/, '').replace(/\((.+)\)/, ' $1').trim()

/** 날짜를 포함하는 기간 중 priority 가 가장 높은 것. 서버의 판정과 같다. */
export function currentPeriod(calendar) {
  return (calendar?.periods ?? [])
    .filter((p) => p.start_date <= calendar.today && calendar.today <= p.end_date)
    .sort((a, b) => b.priority - a.priority)[0] ?? null
}

/** 기간을 학기, 겨울방학, 여름방학으로 묶는다. 지금 기간이 든 묶음이 맨 앞에 온다. */
export function periodGroups(calendar) {
  const current = currentPeriod(calendar)
  const groups = GROUPS.map(({ key, test }) => {
    const periods = (calendar?.periods ?? []).filter((p) => test(p.name)).map((p) => ({ ...p, short: shortName(p.name) }))
    return { key, periods, isCurrent: periods.some((p) => p.id === current?.id) }
  }).filter((g) => g.periods.length)
  return [...groups].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent))
}

export function entriesOf(period, direction, dayType) {
  return (period?.entries ?? []).filter((e) => e.direction === direction && e.day_type === dayType)
}

/**
 * 이 승차장에서 탈 수 있는 편. 제2캠행은 본캠에서 떠나는 편과 정왕역에서 떠나는 편이 한 방향에 섞여 있다.
 */
export function entriesAt(stop, entries) {
  if (stop.direction !== 2) return entries
  return entries.filter((e) => Boolean(stop.fromStation) === Boolean(e.note?.includes('정왕역')))
}

const cleanNote = (note) => note.replace(/\s*·\s*/g, ', ')
const isReturn = (note) => note?.startsWith('회차')

/** 표 아래에 따로 적을 편. 회차, 수시운행, 막차는 표 안에서 표시한다. */
export function specialNotes(entries) {
  return entries
    .filter((e) => e.note && !isReturn(e.note) && e.note !== ON_DEMAND && e.note !== '막차')
    .map((e) => ({ time: e.depart_at, note: cleanNote(e.note) }))
}

export const hasReturnTrips = (entries) => entries.some((e) => isReturn(e.note))

/**
 * 시간표 줄. 수시운행이 여러 시간에 걸치면 시작 줄에 "08:40부터", 끝 줄에 "10:00까지" 로 나눠 적는다.
 * 줄마다 범위를 만들면 한 편뿐인 시간에 "10:00~10:00" 이 나온다.
 */
export function hourRows(items) {
  const list = items.map((x) => ({ ...x, total: serviceMinutes(x.time) })).sort((a, b) => a.total - b.total)
  const blocks = []
  let run = null
  for (const x of list) {
    if (x.note !== ON_DEMAND) {
      run = null
      continue
    }
    if (!run) blocks.push((run = { from: x, to: x }))
    run.to = x
  }
  const hourOf = (x) => Math.floor(x.total / 60)
  return [...new Set(list.map(hourOf))].map((hour) => ({
    hour,
    spans: blocks
      .filter((b) => hourOf(b.from) <= hour && hour <= hourOf(b.to))
      .map((b) => spanLabel(b, hour === hourOf(b.from), hour === hourOf(b.to))),
    times: list.filter((x) => hourOf(x) === hour && x.note !== ON_DEMAND).map((x) => ({ ...x, tag: isReturn(x.note) ? '회' : (x.tag ?? null) })),
  }))
}

function spanLabel({ from, to }, starts, ends) {
  if (from.time === to.time) return `${from.time} ${ON_DEMAND}`
  if (starts && ends) return `${from.time}~${to.time} ${ON_DEMAND}`
  if (starts) return `${from.time}부터 ${ON_DEMAND}`
  if (ends) return `${to.time}까지 ${ON_DEMAND}`
  return ON_DEMAND
}
