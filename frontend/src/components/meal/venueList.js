import { ALL_VENUES } from '../../data/cafeteriaVenues'
import { isOpenNow, isVacationPeriod } from '../../utils/venueOpen'

const FLOOR = { B1: '지하 1층', '1F': '1층', '2F': '2층' }
const BUILDINGS = ['TIP', 'E동', '산학융합관', '중앙도서관']
const FLOORS = ['B1', '1F', '2F']
const DAY_KEY = { Sat: 'saturday', Sun: 'sunday' }

export const placeLabel = (v) => `${v.building} ${FLOOR[v.floor] ?? v.floor}`

export const seasonOf = (now) => (isVacationPeriod(now) ? 'vacation' : 'semester')
export const SEASON_LABEL = { semester: '학기 중', vacation: '방학' }

const dayKeyOf = (now) => DAY_KEY[new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(now)] ?? 'weekday'

/** 매장의 지금 상태. 공휴일 여부는 서버 달력에서 받아 넘긴다. */
export function venueState(venue, now, isHoliday = false) {
  if (isHoliday && venue.closedDays?.includes('holiday')) return { open: false, soon: false, label: '공휴일 휴무' }
  const season = seasonOf(now)
  const day = dayKeyOf(now)
  if (venue.biweekly && day !== 'weekday') return { open: false, soon: false, label: `격주 운영 ${venue.biweekly[season]}` }
  const s = isOpenNow(venue, now)
  if (s.status === 'always') return { open: true, soon: false, label: '24시간' }
  if (s.open) return { open: true, soon: s.status === 'closing', label: `${s.currentPart?.end ?? ''}까지` }
  const slots = venue.schedule?.[season]
  if (slots && !['weekday', 'saturday', 'sunday'].some((d) => slots[d]?.length)) return { open: false, soon: false, label: `${SEASON_LABEL[season]} 휴무` }
  if (s.status === 'before_open' && s.nextChange) return { open: false, soon: true, label: `${s.nextChange}부터` }
  return { open: false, soon: false, label: slots?.[day]?.length ? '영업 종료' : '오늘 휴무' }
}

/** 오늘 영업시간. 끼니가 나뉘면 모두 적는다. */
export function todayHours(venue, now) {
  if (venue.is24h) return '24시간'
  const slots = venue.schedule?.[seasonOf(now)]?.[dayKeyOf(now)] ?? []
  return slots.map((s) => `${s.start}~${s.end}`).join(', ')
}

/** 건물과 층으로 묶는다. 어디로 가야 하는지가 먼저다. */
export function venuesByPlace(now, { onlyOpen = false, isHoliday = false } = {}) {
  const rank = (s) => (s.open ? 0 : s.soon ? 1 : 2)
  return BUILDINGS.flatMap((building) => FLOORS.map((floor) => ({ building, floor })))
    .map(({ building, floor }) => ({
      key: `${building}${floor}`,
      building,
      floor: FLOOR[floor],
      rows: ALL_VENUES.filter((v) => v.building === building && v.floor === floor)
        .map((venue) => ({ venue, state: venueState(venue, now, isHoliday), hours: todayHours(venue, now) }))
        .filter(({ state }) => !onlyOpen || state.open)
        .sort((a, b) => rank(a.state) - rank(b.state)),
    }))
    .filter((g) => g.rows.length)
}
