import { beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

const load = async (state, version) => {
  localStorage.setItem('tal-jungwang', JSON.stringify({ state, version }))
  return (await import('./useAppStore')).default.getState()
}

it('이름으로 저장한 정류장과 즐겨찾기를 정류소 번호로 옮긴다', async () => {
  const s = await load({ selectedBusStation: '시화터미널', themeMode: 'dark', favorites: { stations: ['이마트', '한국공학대', '사라진곳'], routes: ['3400'], keys: [] } }, 8)
  expect(s.selectedStop).toBe('25854')
  expect(s.favorites.stations).toEqual(['25173', '25701'])
  expect(s.favorites.routes).toEqual(['3400'])
  expect(s.themeMode).toBe('dark')
})

it('이미 옮긴 값은 다시 바꾸지 않는다', async () => {
  const s = await load({ selectedStop: 'shuttle-station', favorites: { stations: ['25681'] } }, 9)
  expect(s.selectedStop).toBe('shuttle-station')
  expect(s.favorites.stations).toEqual(['25681'])
})
