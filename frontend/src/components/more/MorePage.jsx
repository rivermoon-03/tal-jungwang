/* global __BUILD_DATE__ -- vite.config.js 의 define 으로 빌드할 때 넣는다 */
import { useState } from 'react'
import { ChevronDown, Star } from 'lucide-react'
import useAppStore from '../../stores/useAppStore'
import { useNotices } from '../../hooks/useMore'
import { arsLabel, getStop } from '../../data/stops'
import { linkProps } from '../../lib/nav'
import Segmented from '../kit/Segmented'
import { Skeleton } from '../kit/bits'
import { BackBar, Column, Empty, LinkRow, PageBody, Section } from '../kit/layout'
import HelpPage from './HelpPage'

const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '개발'
const THEMES = [
  { value: 'system', label: '시스템' },
  { value: 'light', label: '라이트' },
  { value: 'dark', label: '다크' },
]
const SIZES = ['작게', '보통', '크게'].map((label, value) => ({ label, value }))

/** 앱 공지와 설정 */
export default function MorePage({ pathname }) {
  if (pathname === '/more/help') {
    return (
      <div>
        <BackBar title="도움말" fallback="/more" />
        <div className="mx-auto w-full max-w-[720px] pt-2"><HelpPage embedded /></div>
      </div>
    )
  }
  return (
    <div>
      <h1 className="sr-only">더보기</h1>
      <PageBody columns="minmax(0,1fr) 380px">
        <Column>
          <AppNotices />
          <Section title="정보">
            <LinkRow as="a" {...linkProps('/more/help')} title="도움말" desc="홈 화면 위젯, 자주 묻는 질문" />
            <LinkRow as="a" {...linkProps('/privacy')} title="개인정보처리방침" />
            <p className="flex min-h-[52px] items-center justify-between border-t border-line-soft px-4 text-f15 text-ink">
              빌드 날짜 <span className="tabular-nums text-mute">{BUILD_DATE}</span>
            </p>
          </Section>
        </Column>
        <Settings />
      </PageBody>
    </div>
  )
}

function AppNotices() {
  const { data, loading } = useNotices()
  const [open, setOpen] = useState(null)
  return (
    <Section title="앱 공지">
      {loading && !data && <Skeleton className="mx-4 mb-4 h-32" />}
      {!loading && !data?.length && <Empty>{data ? '아직 공지가 없어요' : '공지를 불러오지 못했어요'}</Empty>}
      <ul>
        {(data ?? []).map((n) => {
          const on = open === n.id
          return (
            <li key={n.id} className="border-t border-line-soft">
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : n.id)} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface-2 md:hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-f15 text-ink">{n.title}</span>
                  <span className="block text-f13 tabular-nums text-mute">{n.created_at.slice(0, 10).replaceAll('-', '.')}</span>
                </span>
                <ChevronDown size={17} className={`flex-none text-mute transition-transform ${on ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {/* 예전 공지에는 줄바꿈이 글자 그대로 \n 으로 저장돼 있다. */}
              {on && <p className="whitespace-pre-line px-4 pb-4 text-f15 leading-relaxed text-ink-2">{n.content.replaceAll('\\n', '\n')}</p>}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

function Settings() {
  const theme = useAppStore((s) => s.themeMode)
  const setTheme = useAppStore((s) => s.setThemeMode)
  const size = useAppStore((s) => s.fontScale)
  const setSize = useAppStore((s) => s.setFontScale)
  const favorites = useAppStore((s) => s.favorites?.stations) ?? []
  const toggle = useAppStore((s) => s.toggleFavoriteStation)
  const setSelected = useAppStore((s) => s.setSelectedStop)
  const label = 'px-4 pb-1.5 pt-3 text-f14 text-mute'
  return (
    <Section title="설정">
      <h3 className={label}>화면 테마</h3>
      <Segmented className="mx-4" label="화면 테마" options={THEMES} value={theme} onChange={setTheme} />
      <h3 className={label}>글자 크기</h3>
      <Segmented className="mx-4" label="글자 크기" options={SIZES} value={size} onChange={setSize} />
      <h3 className={label}>즐겨찾는 정류장</h3>
      {favorites.map(getStop).filter(Boolean).map((s) => (
        <div key={s.id} className="flex items-center border-t border-line-soft pr-1.5 first-of-type:border-t-0">
          <a {...linkProps('/')} onClickCapture={() => setSelected(s.id)} className="min-w-0 flex-1 px-4 py-2.5">
            <span className="block text-f15 text-ink">{s.name}</span>
            <span className="block text-f13 tabular-nums text-mute">{[arsLabel(s.id), s.toward].filter(Boolean).join('  ')}</span>
          </a>
          <button type="button" aria-label={`${s.name} 즐겨찾기 해제`} onClick={() => toggle(s.id)} className="grid h-11 w-11 place-items-center">
            <Star size={20} className="fill-[#f4b63f] text-[#f4b63f]" aria-hidden="true" />
          </button>
        </div>
      ))}
      {!favorites.length && <p className="px-4 pb-5 pt-1 text-f15 text-ink-2">정류장 이름 옆의 별을 누르면 여기에 모여요</p>}
      <div className="h-2" />
    </Section>
  )
}
