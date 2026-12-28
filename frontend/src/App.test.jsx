import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

const { stub } = vi.hoisted(() => ({
  stub: (id) => ({ default: (props) => <div data-testid={id} data-props={JSON.stringify(props)} /> }),
}))
vi.mock('./components/home/HomePage', () => stub('home'))
vi.mock('./components/transit/TransitPage', () => stub('transit'))
vi.mock('./components/transit/StopPage', () => stub('stop'))
vi.mock('./components/transit/RoutePage', () => stub('route'))
vi.mock('./components/transit/ShuttlePage', () => stub('shuttle'))
vi.mock('./components/transit/SubwayPage', () => stub('subway'))
vi.mock('./components/transit/RoadPage', () => stub('road'))
vi.mock('./components/meal/SchoolFoodPage', () => stub('meal'))
vi.mock('./components/meal/MealVenuePage', () => stub('venue'))
vi.mock('./components/more/MorePage', () => stub('more'))
vi.mock('./components/notices/NoticesPage', () => stub('notices'))
vi.mock('./pages/PrivacyPage', () => stub('privacy'))
vi.mock('./components/layout/PWAInstallBanner', () => ({ default: () => null }))
vi.mock('./components/shell/AppShell', () => ({ default: ({ children }) => <div>{children}</div> }))

import App from './App'

function open(path) {
  window.history.replaceState({}, '', path)
  render(<App />)
}
const props = async (id) => JSON.parse((await screen.findByTestId(id)).dataset.props)

describe('App 라우팅', () => {
  beforeEach(() => window.history.replaceState({}, '', '/'))

  it.each([
    ['/', 'home'],
    ['/transit', 'transit'],
    ['/cafeteria', 'meal'],
    ['/more', 'more'],
    ['/more/settings', 'more'],
    ['/transit/road', 'road'],
    ['/notices', 'notices'],
    ['/privacy', 'privacy'],
  ])('%s → %s', async (path, id) => {
    open(path)
    expect(await screen.findByTestId(id)).toBeInTheDocument()
  })

  it('노선 화면에 노선, 정류장, 순번을 넘긴다', async () => {
    open(`/transit/bus/${encodeURIComponent('시흥33')}?stop=25701&seq=26`)
    expect(await props('route')).toEqual({ routeNo: '시흥33', stopId: '25701', seq: 26 })
  })

  it('예전 주소의 GBIS 정류장 id 를 정류소 번호로 바꾼다', async () => {
    open('/transit/bus/5602?stop=224000567&view=history')
    expect(await props('route')).toEqual({ routeNo: '5602', stopId: '25174', seq: null })
  })

  it('예전 시간표 주소도 같은 화면을 연다', async () => {
    open('/transit/subway/timetable?key=line4_up')
    expect(await props('subway')).toEqual({ dirKey: 'line4_up' })
  })

  it('예전 셔틀 시간표 주소의 방향을 그대로 쓴다', async () => {
    open('/transit/shuttle/timetable?dir=0')
    expect(await props('shuttle')).toEqual({ dir: 0 })
  })

  it('식당 상세에 디코딩한 id 를 넘긴다', async () => {
    open('/cafeteria/student-cafeteria')
    expect(await props('venue')).toEqual({ venueId: 'student-cafeteria' })
  })

  it.each([
    ['/schedule', 'transit', '/transit'],
    ['/route/bus:33', 'transit', '/transit'],
    ['/facilities?tab=diet', 'meal', '/cafeteria'],
    ['/favorites', 'home', '/'],
  ])('옛 주소 %s 는 새 화면으로 바꾼다', async (path, id, to) => {
    open(path)
    expect(await screen.findByTestId(id)).toBeInTheDocument()
    expect(window.location.pathname).toBe(to)
  })
})
