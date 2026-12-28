import { Suspense, useEffect, useState } from 'react'
import useAppStore from './stores/useAppStore'
import { useTheme } from './hooks/useTheme'
import { useFontScale } from './hooks/useFontScale'
import { navigate, transitionKind, useLocation } from './lib/nav'
import AppShell from './components/shell/AppShell'
import PWAInstallBanner from './components/layout/PWAInstallBanner'
import HomePage from './components/home/HomePage'
import { DEFAULT_STOP, toStopId } from './data/stops'
import { lazyWithReload } from './utils/lazyWithReload'

// 첫 화면(홈)만 바로 싣고 나머지 탭은 들어갈 때 받는다.
const TransitPage = lazyWithReload(() => import('./components/transit/TransitPage'))
const StopPage = lazyWithReload(() => import('./components/transit/StopPage'))
const RoutePage = lazyWithReload(() => import('./components/transit/RoutePage'))
const ShuttlePage = lazyWithReload(() => import('./components/transit/ShuttlePage'))
const SubwayPage = lazyWithReload(() => import('./components/transit/SubwayPage'))
const RoadPage = lazyWithReload(() => import('./components/transit/RoadPage'))
const SchoolFoodPage = lazyWithReload(() => import('./components/meal/SchoolFoodPage'))
const MealVenuePage = lazyWithReload(() => import('./components/meal/MealVenuePage'))
const MorePage = lazyWithReload(() => import('./components/more/MorePage'))
const NoticesPage = lazyWithReload(() => import('./components/notices/NoticesPage'))
const PrivacyPage = lazyWithReload(() => import('./pages/PrivacyPage'))

// 옛 주소. 북마크, 위젯 딥링크가 아직 쓴다.
const LEGACY = [
  [/^\/schedule/, '/transit'],
  [/^\/route\//, '/transit'],
  [/^\/facilities/, '/cafeteria'],
  [/^\/favorites/, '/'],
]

function legacyTarget(pathname) {
  return LEGACY.find(([re]) => re.test(pathname))?.[1] ?? null
}

function decode(s) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export function Page({ pathname, query }) {
  if (pathname === '/') return <HomePage />
  if (pathname === '/transit') return <TransitPage place={query.get('place')} />
  if (pathname.startsWith('/transit/stop/')) return <StopPage stopId={toStopId(decode(pathname.slice('/transit/stop/'.length)))} />
  if (pathname.startsWith('/transit/bus/')) {
    return <RoutePage routeNo={decode(pathname.slice('/transit/bus/'.length))} stopId={toStopId(query.get('stop'))} seq={Number(query.get('seq')) || null} />
  }
  // '/timetable' 이 붙은 주소는 예전 화면의 것이다. 쿼리 이름은 그대로 쓴다.
  if (pathname.startsWith('/transit/subway')) return <SubwayPage dirKey={query.get('key')} />
  if (pathname.startsWith('/transit/shuttle')) return <ShuttlePage dir={Number(query.get('dir') ?? 1)} />
  if (pathname.startsWith('/transit/road')) return <RoadPage dir={query.get('dir')} />
  if (pathname === '/cafeteria') return <SchoolFoodPage />
  if (pathname.startsWith('/cafeteria/')) return <MealVenuePage venueId={decode(pathname.slice('/cafeteria/'.length))} />
  if (pathname.startsWith('/more')) return <MorePage pathname={pathname} />
  if (pathname.startsWith('/notices')) return <NoticesPage category={query.get('category')} />
  if (pathname.startsWith('/privacy')) return <PrivacyPage />
  return <HomePage />
}

export default function App() {
  const { pathname, query } = useLocation()
  useTheme()
  useFontScale()

  const legacy = legacyTarget(pathname)
  const shown = legacy ?? pathname
  // 경로가 바뀌는 렌더에서 바로 전환 종류를 정한다(effect 로 미루면 한 프레임 늦게 붙는다).
  const [trans, setTrans] = useState({ path: shown, kind: null })
  if (trans.path !== shown) setTrans({ path: shown, kind: transitionKind(trans.path, shown) })
  useEffect(() => {
    if (legacy) navigate(legacy, { replace: true })
  }, [legacy])

  // 예전에 설치한 PWA 숏컷(?commute=up|down). 정왕역 셔틀과 학교 앞 정류장을 연다.
  useEffect(() => {
    const commute = new URLSearchParams(window.location.search).get('commute')
    if (commute !== 'up' && commute !== 'down') return
    useAppStore.getState().setSelectedStop(commute === 'up' ? 'shuttle-station' : DEFAULT_STOP)
    navigate('/', { replace: true })
  }, [])

  return (
    <AppShell banner={<PWAInstallBanner />}>
      <Suspense fallback={null}>
        <div key={shown} className={`flex flex-1 flex-col ${trans.kind ? `tj-page-${trans.kind}` : ''}`}>
          <Page pathname={shown} query={query} />
        </div>
      </Suspense>
    </AppShell>
  )
}
