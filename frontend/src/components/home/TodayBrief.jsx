import { ChevronRight } from 'lucide-react'
import { useCafeteriaMenu } from '../../hooks/useCafeteria'
import { useSchoolBoardNotices } from '../../hooks/useMore'
import { linkProps } from '../../lib/nav'
import { extractDayKeys, getTodayDayKey, isMenuWeekStale } from '../../utils/cafeteriaDays'
import { formatNoticeDday, noticeDdayNumber } from '../../utils/noticeDeadline'
import { parseMealTimeRange } from '../cafeteria/mealMenu'
import { clockToMinutes, nowMinutes } from '../transit/format'
import { MEAL_KINDS, pickMeal } from '../meal/mealSelect'
import DdayBadge from '../notices/DdayBadge'

/** 학생식당에서 지금 먹을 수 있거나 다음에 열리는 끼니 */
function nextMeal(menu, nowMin) {
  const section = menu?.cafeterias?.find((c) => c.name.includes('학생식당'))
  const keys = extractDayKeys(section, menu?.week_start, menu?.year)
  if (!section) return '식단을 불러오지 못했어요'
  if (isMenuWeekStale(menu.week_start, menu.year, keys)) return '이번 주 식단이 아직 안 올라왔어요'
  const today = getTodayDayKey(menu.week_start, menu.year, keys)
  for (const kind of MEAL_KINDS) {
    const meal = pickMeal(section, kind, today)
    const range = meal?.time && parseMealTimeRange(meal.time)
    if (meal?.items.length && !meal.closed && range && nowMin < clockToMinutes(range[1])) return `${meal.items[0]}, ${kind} ${range[1]}까지`
  }
  return '오늘 남은 학식이 없어요'
}

/** 마감이 가장 가까운 공지. 마감이 있는 글이 없으면 최신 글. 취업 글은 양이 많아 다른 글을 가리므로 뺀다. */
function pickNotice(notices) {
  const rows = (notices ?? []).filter((n) => n.category !== 'job').map((n) => ({ ...n, days: noticeDdayNumber(n.title, n.published_at) }))
  const due = rows.filter((n) => n.days != null).sort((a, b) => a.days - b.days)
  return due[0] ?? rows[0] ?? null
}

function Line({ href, label, text, trailing }) {
  return (
    <a {...linkProps(href)} className="flex min-h-[52px] items-center gap-3 border-t border-line-soft px-4 first:border-t-0 active:bg-surface-2 md:hover:bg-surface-2">
      <span className="w-8 flex-none text-f14 text-mute">{label}</span>
      <span className="min-w-0 flex-1 truncate text-f15 text-ink">{text}</span>
      {trailing ?? <ChevronRight size={16} className="flex-none text-mute-2" aria-hidden="true" />}
    </a>
  )
}

export default function TodayBrief() {
  const { data: menu, loading } = useCafeteriaMenu()
  const { data: board } = useSchoolBoardNotices('all')
  const notice = pickNotice(board)
  const meal = loading && !menu ? ' ' : nextMeal(menu, nowMinutes())
  const dday = notice && formatNoticeDday(notice.title, notice.published_at)
  return (
    <div className="border-t-8 border-bg">
      <Line href="/cafeteria" label="학식" text={meal} />
      {notice && <Line href="/notices" label="공지" text={notice.title} trailing={dday && <DdayBadge days={notice.days} />} />}
    </div>
  )
}
