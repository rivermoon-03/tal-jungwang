import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { DEFAULT_STOP, toStopId } from '../data/stops'

const useAppStore = create(
  persist(
    (set) => ({
      themeMode: 'system', // 'light' | 'dark' | 'system'
      setThemeMode: (mode) => set({ themeMode: mode }),

      // 0 작게, 1 보통, 2 크게. useFontScale 이 --tj-font-scale 로 바꾼다.
      fontScale: 1,
      setFontScale: (v) => set({ fontScale: v }),

      // 홈 지도에서 고른 정류장(data/stops.js 의 id). 다음에 앱을 열 때도 여기서 시작한다.
      selectedStop: DEFAULT_STOP,
      setSelectedStop: (id) => set({ selectedStop: id }),

      // stations 는 정류장 id 목록이다. 나머지는 예전 버전이 저장한 값이고 지우지 않고 보관만 한다.
      favorites: { routes: [], stations: [], venues: [], keys: [] },
      toggleFavoriteStation: (id) =>
        set((s) => {
          const stations = s.favorites.stations.includes(id)
            ? s.favorites.stations.filter((st) => st !== id)
            : [...s.favorites.stations, id]
          return { favorites: { ...s.favorites, stations } }
        }),

      // darkMode 는 useTheme 이 themeMode 와 시스템 설정으로 정한 실제 화면 상태다.
      // 보이는 상태를 기준으로 뒤집어야 system 이어도 첫 번에 바뀐다.
      darkMode: false,
      toggleDarkMode: () => set((s) => ({ themeMode: s.darkMode ? 'light' : 'dark' })),
    }),
    {
      name: 'tal-jungwang',
      version: 9,
      migrate: (state, fromVersion) => {
        if (!state) return state
        // v1 → v2: 버스 그룹 4분할
        if (fromVersion < 2 && state.selectedBusGroup) {
          const map = {
            '정왕역': '정왕역행',
            '서울':   '버스 - 서울행',
            '서울행': '버스 - 서울행',
          }
          state.selectedBusGroup = map[state.selectedBusGroup] ?? state.selectedBusGroup
        }
        // v2 → v3: 버스 그룹 3분할 (등교/하교/기타)
        if (fromVersion < 3 && state.selectedBusGroup) {
          const map = {
            '정왕역행':      '하교',
            '버스 - 서울행': '하교',
            '버스 - 학교행': '등교',
          }
          state.selectedBusGroup = map[state.selectedBusGroup] ?? state.selectedBusGroup
        }
        // v3 → v4: 2단 스냅 snapMode 도입 + 레거시 collapsed 제거
        if (fromVersion < 4) {
          const valid = new Set(['default', 'dashboard', 'map'])
          if (!valid.has(state.snapMode)) state.snapMode = 'default'
          delete state.headerCollapsed
          delete state.cardCollapsed
        }
        // v4 → v5: selectedBusGroup → selectedBusStation + selectedBusDirection
        if (fromVersion < 5) {
          const prev = state.selectedBusGroup
          if (prev === '등교' || prev === '기타') {
            state.selectedBusStation = '이마트'
          } else {
            state.selectedBusStation = '한국공학대'
          }
          state.selectedBusDirection = '하교'
          delete state.selectedBusGroup
        }
        // v6 → v7: 지금 탭 제거. 관련 키 정리.
        if (fromVersion < 7) {
          delete state.commuteMode
          delete state.commuteModeOverride
          delete state.selectedDestinationCode
          delete state.firstScreen
        }
        // v7 → v8: 즐겨찾기 키 스키마 통합(utils/favKey.js). 기존 favorites.routes는
        // 그대로 둔다(레거시 형식과의 런타임 호환은 matchesLegacy가 담당). 신규
        // 통합 스키마를 저장할 favorites.keys 배열만 추가한다.
        if (fromVersion < 8) {
          if (state.favorites && typeof state.favorites === 'object') {
            if (!Array.isArray(state.favorites.keys)) state.favorites.keys = []
          }
        }
        // v8 → v9: 정류장을 이름이 아니라 정류소 번호로 저장한다.
        if (fromVersion < 9) {
          state.selectedStop = toStopId(state.selectedBusStation) ?? DEFAULT_STOP
          if (Array.isArray(state.favorites?.stations)) {
            state.favorites = { ...state.favorites, stations: [...new Set(state.favorites.stations.map(toStopId).filter(Boolean))] }
          }
        }
        return state
      },
      storage: createJSONStorage(() => {
        // 시크릿 모드 / localStorage 실패 시 in-memory 폴백
        try {
          localStorage.setItem('__test__', '1')
          localStorage.removeItem('__test__')
          return localStorage
        } catch {
          const mem = {}
          return {
            getItem: (k) => mem[k] ?? null,
            setItem: (k, v) => { mem[k] = v },
            removeItem: (k) => { delete mem[k] },
          }
        }
      }),
      // zustand persist 기본 merge는 최상위 키를 얕게(shallow) 덮어쓴다.
      // favorites처럼 중첩 객체에 새 필드(venues)를 추가하면, 구버전 persisted
      // state(venues 없음)가 favorites 전체를 통째로 덮어써 새 필드가 사라진다.
      // → favorites만 얕은 병합을 한 번 더 해 새 필드 기본값을 보존한다.
      merge: (persistedState, currentState) => {
        const merged = { ...currentState, ...persistedState }
        if (persistedState && typeof persistedState === 'object' && persistedState.favorites) {
          merged.favorites = { ...currentState.favorites, ...persistedState.favorites }
        }
        return merged
      },
      partialize: (state) => ({
        themeMode: state.themeMode,
        fontScale: state.fontScale,
        favorites: state.favorites,
        selectedStop: state.selectedStop,
      }),
    }
  )
)

export default useAppStore
