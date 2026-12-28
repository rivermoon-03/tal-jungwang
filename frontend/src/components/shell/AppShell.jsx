import { useEffect, useRef } from 'react'
import { BusFront, House, Menu, Moon, NotebookText, Sun, Utensils } from 'lucide-react'
import useAppStore from '../../stores/useAppStore'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { useWeather } from '../../hooks/useWeather'
import { linkProps, useLocation } from '../../lib/nav'

const under = (base) => (p) => p === base || p.startsWith(`${base}/`)
const TABS = [
  { href: '/', label: '홈', Icon: House, match: (p) => p === '/' },
  { href: '/transit', label: '교통', Icon: BusFront, match: under('/transit') },
  { href: '/cafeteria', label: '학식', Icon: Utensils, match: under('/cafeteria') },
  { href: '/notices', label: '공지', Icon: NotebookText, match: under('/notices') },
  { href: '/more', label: '더보기', Icon: Menu, match: (p) => under('/more')(p) || under('/privacy')(p) },
]

/**
 * 모바일은 아래 탭, PC 는 위 탭이다.
 * html, body, #root 가 overflow: hidden 이라 스크롤은 main 이 맡는다. 화면을 옮기면 main 을 맨 위로 돌린다.
 */
export default function AppShell({ banner, children }) {
  const isDesktop = useIsDesktop()
  const { pathname } = useLocation()
  const mainRef = useRef(null)

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex h-dvh flex-col bg-bg">
      {/* iOS PWA(black-translucent)는 상태 표시줄 밑까지 그리므로 위쪽 안전 영역을 비운다. */}
      <header className="z-30 flex-none border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
        <div className="flex h-[52px] items-center gap-6 px-4 md:h-[60px] md:px-5">
          <a {...linkProps('/')} className="text-f18 font-extrabold tracking-tight text-ink md:text-f20">
            탈:정왕
          </a>
          {isDesktop && (
            <nav aria-label="메뉴" className="flex h-full">
              {TABS.map(({ href, label, match }) => {
                const on = match(pathname)
                return (
                  <a
                    key={href}
                    {...linkProps(href)}
                    aria-current={on ? 'page' : undefined}
                    className={`flex h-full items-center border-b-2 px-3.5 text-f16 ${on ? 'border-ink font-extrabold text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}
                  >
                    {label}
                  </a>
                )
              })}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-1">
            <WeatherText />
            <ThemeToggle />
          </div>
        </div>
      </header>
      {banner}
      {/* 지도가 있는 화면은 absolute inset-0 으로 남은 높이를 그대로 채운다. */}
      <main ref={mainRef} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {children}
      </main>
      {!isDesktop && (
        <nav aria-label="하단 탭" className="z-30 flex flex-none border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
          {TABS.map(({ href, label, Icon, match }) => {
            const on = match(pathname)
            return (
              <a
                key={href}
                {...linkProps(href)}
                aria-current={on ? 'page' : undefined}
                className={`flex h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-f12 ${on ? 'font-extrabold text-ink' : 'text-mute'}`}
              >
                <Icon size={21} strokeWidth={on ? 2.4 : 1.9} aria-hidden="true" />
                {label}
              </a>
            )
          })}
        </nav>
      )}
    </div>
  )
}

function WeatherText() {
  const { weather } = useWeather()
  if (weather?.currentTemp == null) return null
  const warning = weather.warning?.copy
  return (
    <span className="whitespace-nowrap text-f14 text-ink-2" title={warning ?? undefined}>
      {[weather.currentSky, `${Math.round(weather.currentTemp)}°`].filter(Boolean).join(' ')}
      {weather.rainProb >= 60 && <span className="ml-1.5 font-extrabold text-accent-ink">비 {weather.rainProb}%</span>}
    </span>
  )
}

function ThemeToggle() {
  const dark = useAppStore((s) => s.darkMode)
  const toggle = useAppStore((s) => s.toggleDarkMode)
  const Icon = dark ? Moon : Sun
  return (
    <button type="button" onClick={toggle} aria-label={dark ? '라이트 모드로' : '다크 모드로'} className="-mr-2.5 grid h-11 w-11 place-items-center rounded-full text-ink-2">
      <Icon size={20} aria-hidden="true" />
    </button>
  )
}
