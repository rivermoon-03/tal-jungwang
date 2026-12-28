import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAcademicCalendar, useSchoolBoardNotices } from '../../hooks/useMore'
import { formatDateOrRange, formatDday, isEventInProgress } from '../../utils/academicCalendar'
import { noticeDdayNumber } from '../../utils/noticeDeadline'
import { isNoticeUnread, markNoticesSeenByOwnCategory } from '../../utils/noticeReadState'
import { navigate } from '../../lib/nav'
import { Skeleton } from '../kit/bits'
import { Column, Empty, PageBody, Section, TabBar } from '../kit/layout'
import AcademicCalendarGrid from '../more/AcademicCalendarGrid'
import { NOTICE_CATEGORIES } from '../more/noticeCategories'
import DdayBadge from './DdayBadge'

const STEP = 20
const TABS = NOTICE_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))
const shortDate = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit' }).format(new Date(iso)).replace('/', '.')

/** 학교 공지. 제목과 마감이 먼저 보인다. */
export default function NoticesPage({ category }) {
  const active = TABS.some((t) => t.value === category) ? category : 'all'
  return (
    <div>
      <h1 className="sr-only">공지</h1>
      <TabBar label="공지 분류" sticky options={TABS} value={active} onChange={(v) => navigate(v === 'all' ? '/notices' : `/notices?category=${v}`, { replace: true })} />
      <PageBody columns="minmax(0,1fr) 380px">
        <NoticeList key={active} category={active} />
        <Schedule />
      </PageBody>
    </div>
  )
}

function NoticeList({ category }) {
  const { data, loading, error, refetch } = useSchoolBoardNotices(category)
  const [count, setCount] = useState(STEP)
  const notices = data ?? []

  // 계정이 없어 읽음 상태는 기기에만 둔다. 목록에 나온 글을 본 것으로 적고, 다음에 새로 온 글에만 점을 찍는다.
  useEffect(() => {
    if (data?.length) markNoticesSeenByOwnCategory(data)
  }, [data])

  if (loading && !data) return <Section><div className="space-y-3 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div></Section>
  if (!data)
    return (
      <Section>
        <div className="px-4 py-8 text-center">
          <p className="text-f16 text-ink">{error ? '공지를 불러오지 못했어요' : '공지가 없어요'}</p>
          <button type="button" onClick={refetch} className="mx-auto mt-3 flex h-11 items-center gap-1.5 rounded-lg border border-line px-4 text-f15 font-extrabold text-ink">
            <RefreshCw size={16} aria-hidden="true" />
            다시 시도
          </button>
        </div>
      </Section>
    )
  if (!notices.length) return <Section><Empty>이 분류에는 새 공지가 없어요</Empty></Section>

  return (
    <Section>
      <ul>
        {notices.slice(0, count).map((n) => {
          const unread = isNoticeUnread(n.category, n.id)
          return (
            <li key={`${n.category}${n.id}`} className="border-t border-line-soft first:border-t-0">
              <a href={n.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[64px] items-start gap-3 px-4 py-3 active:bg-surface-2 md:hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-f16 leading-snug text-ink">
                    {n.title}
                    {unread && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle"><span className="sr-only">새 글</span></span>}
                  </span>
                  <span className="mt-0.5 block text-f13 tabular-nums text-mute">{n.category_label}  {shortDate(n.published_at)}</span>
                </span>
                <DdayBadge days={noticeDdayNumber(n.title, n.published_at)} />
              </a>
            </li>
          )
        })}
      </ul>
      {notices.length > count && (
        <button type="button" onClick={() => setCount((c) => c + STEP)} className="h-12 w-full border-t border-line-soft text-f14 text-ink-2">
          {notices.length - count}개 더보기
        </button>
      )}
    </Section>
  )
}

function Schedule() {
  const { data } = useAcademicCalendar()
  const [focus, setFocus] = useState(null)
  const events = [data?.next, ...(data?.upcoming ?? [])].filter(Boolean)
  if (!events.length) return null
  return (
    <Column>
      <Section title="학사일정">
        <ul>
          {events.slice(0, 5).map((e) => (
            <li key={`${e.title}${e.start_date}`} className="border-t border-line-soft">
              <button type="button" onClick={() => setFocus(e.start_date)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface-2 md:hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-f15 text-ink">{e.title}</span>
                  <span className="block text-f13 tabular-nums text-mute">{formatDateOrRange(e.start_date, e.end_date)}</span>
                </span>
                <span className={`flex-none text-f13 font-extrabold tabular-nums ${isEventInProgress(e) ? 'text-accent-ink' : 'text-ink-2'}`}>{isEventInProgress(e) ? '진행 중' : formatDday(e.start_date)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Section>
      <Section>
        <div className="p-3">
          <AcademicCalendarGrid key={focus ?? 'today'} events={events} initialDate={focus} />
        </div>
      </Section>
    </Column>
  )
}
