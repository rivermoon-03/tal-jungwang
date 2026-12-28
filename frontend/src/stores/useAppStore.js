import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { DEFAULT_STOP, toStopId } from '../data/stops'

/**
 * PC 사이드바의 서브탭(?tab= / ?nav=)을 주소에서 읽어 초기값으로 쓴다.
 * 값이 없거나 허용 목록 밖이면 기본값으로 떨어진다(잘못된 링크로도 앱이 열리게).
 */
function readInitialSubTab(param, allowed, fallback) {
  if (typeof window === 'undefined') return fallback
  try {
    const v = new URLSearchParams(window.location.search).get(param)
    return allowed.includes(v) ? v : fallback
  } catch {
    return fallback
  }
}

const useAppStore = create(
  persist(
    (set, get) => ({
      // ── 기존 필드 (유지) ─────────────────────────────────────────────
      activeTab: 'main',
      setActiveTab: (tab) => set({ activeTab: tab }),
      userLocation: null,
      setUserLocation: (loc) => set({ userLocation: loc }),
      sheetOpen: false,
      setSheetOpen: (open) => set({ sheetOpen: open }),

      // ── 신규 테마 / UX 상태 (persist 대상) ───────────────────────────
      themeMode: 'system',          // 'light' | 'dark' | 'system'
      setThemeMode: (mode) => set({ themeMode: mode }),

      // F4 글자 크기: 0(작게)·1(보통)·2(크게). useFontScale이 --tj-font-scale로 변환.
      fontScale: 1,
      setFontScale: (v) => set({ fontScale: v }),

      selectedMode: 'bus',          // 'bus' | 'subway' | 'shuttle' | 'taxi'
      setSelectedMode: (mode) => set({ selectedMode: mode }),


      selectedSubwayStation: '정왕', // '정왕' | '초지' | '시흥시청'
      setSubwayStation: (station) => set({ selectedSubwayStation: station }),

      // 버스 정류장·방향 (각각 독립 상태)
      // station: '한국공학대' | '이마트' | '시흥시청' | '서울'
      // direction: '등교' | '하교'  (정류장별 허용 방향은 busStationConfig에서 정의)
      // 홈 지도에서 고른 정류장(data/stops.js 의 id). 다음에 앱을 열 때도 여기서 시작한다.
      selectedStop: DEFAULT_STOP,
      setSelectedStop: (id) => set({ selectedStop: id }),

      selectedBusStation: '한국공학대',
      setBusStation: (station) => set({ selectedBusStation: station }),
      selectedBusDirection: '하교',
      setBusDirection: (direction) => set({ selectedBusDirection: direction }),

      // PC 대시보드 정류장 GPS auto 모드. true면 useUserLocation 좌표 기준으로
      // 가장 가까운 정류장을 자동 선택. 사용자가 수동 chip 클릭 시 false로 전환.
      // "자동" chip 클릭 시 다시 true로 복귀.
      busStationAutoMode: true,
      setBusStationAutoMode: (v) => set({ busStationAutoMode: v }),

      // 셔틀 캠퍼스 ('main' = 본캠 direction 0/1, 'second' = 2캠 direction 2/3)
      selectedShuttleCampus: 'main',
      setShuttleCampus: (campus) => set({ selectedShuttleCampus: campus }),

      // 방향 수동 오버라이드. null일 때 effectiveDirection은 시간대로 자동 판정된다.
      // in-memory 전용 (persist 제외) — 새로고침 시 해제되어 자동 모드로 복귀.
      directionOverride: null,     // '등교' | '하교' | null
      setDirectionOverride: (dir) => set({ directionOverride: dir }),

      // 셔틀 화면에서 고른 방향(0 등교, 1 하교). null 이면 등하교 자동 판정을 따른다. persist 하지 않는다.
      shuttleDirection: null,
      setShuttleDirection: (dir) => set({ shuttleDirection: dir }),


      // ── PC 사이드바 컨텍스트 서브내비 (persist 제외, 새로고침 시 초기화) ──
      // PCSidebar와 학식/더보기 PC 레이아웃이 서로 다른 컴포넌트 트리에 있어
      // (App.jsx의 형제) URL 없이 뷰를 동기화할 최소 침습 지점으로 store를 쓴다.
      // 학식은 diet/venues에 대응하는 안정 URL이 없어 store가 유일한 출처다.
      // 초기값은 주소의 ?tab= / ?nav= 를 우선한다. 사이드바가 서브탭을 주소에
      // 남기므로, 그 주소로 새로 들어왔을 때 같은 화면이 열려야 한다.

      // 공지 탭의 PC 서브내비(학사공지/앱 공지). 사이드바와 콘텐츠가 App.jsx 상
      // 형제라 URL 없이 뷰를 맞출 지점이 store 뿐이다.
      pcNoticesTab: 'academic',
      setPcNoticesTab: (tab) => set({ pcNoticesTab: tab }),
      pcMoreNav: readInitialSubTab('nav', ['academic', 'notices', 'settings', 'app-info'], 'academic'),
      setPcMoreNav: (nav) => set({ pcMoreNav: nav }),


      // ── 즐겨찾기 ─────────────────────────────────────────────────────
      // venues: F2 매점/식당(cafeteriaVenues) 즐겨찾기 id 배열.
      // keys: utils/favKey.js의 makeFavKey 스키마("${mode}:${id}:${direction}")로
      // 저장하는 신규 통합 즐겨찾기 배열(v8). routes는 레거시 형식(순수
      // 노선번호 / "${busGroup}:${routeNo}")을 그대로 유지하는 채널이고, 신규·
      // 구버전 어느 쪽으로 저장됐어도 utils/favKey.js의 matchesLegacy가 둘 다
      // 인식한다 — 마이그레이션 시점에 routes를 keys로 일괄 변환하지 않는다.
      favorites: { routes: [], stations: [], venues: [], keys: [] },
      toggleFavoriteRoute: (id) =>
        set((s) => {
          const routes = s.favorites.routes.includes(id)
            ? s.favorites.routes.filter((r) => r !== id)
            : [...s.favorites.routes, id]
          return { favorites: { ...s.favorites, routes } }
        }),
      toggleFavoriteStation: (id) =>
        set((s) => {
          const stations = s.favorites.stations.includes(id)
            ? s.favorites.stations.filter((st) => st !== id)
            : [...s.favorites.stations, id]
          return { favorites: { ...s.favorites, stations } }
        }),
      // F2: 매점/식당 즐겨찾기 토글. routes/stations와 동일한 불변 배열 갱신 패턴.
      toggleFavoriteVenue: (id) =>
        set((s) => {
          const venues = (s.favorites.venues ?? []).includes(id)
            ? s.favorites.venues.filter((v) => v !== id)
            : [...(s.favorites.venues ?? []), id]
          return { favorites: { ...s.favorites, venues } }
        }),
      // 신규 favKey(utils/favKey.js makeFavKey 결과) 토글/조회. toggleFavoriteRoute는
      // 다른 화면이 아직 쓰고 있어 그대로 유지한다(리디자인 단계에서 점진 교체).
      toggleFavoriteKey: (key) =>
        set((s) => {
          const keys = (s.favorites.keys ?? []).includes(key)
            ? s.favorites.keys.filter((k) => k !== key)
            : [...(s.favorites.keys ?? []), key]
          return { favorites: { ...s.favorites, keys } }
        }),
      isFavoriteKey: (key) => (get().favorites.keys ?? []).includes(key),

      // ── PWA / 알림 ───────────────────────────────────────────────────
      pwaBannerDismissedAt: null,
      dismissPwaBanner: () => set({ pwaBannerDismissedAt: Date.now() }),


      // ── 다크모드 토글 ─────────────────────────────────────────────────
      // darkMode는 useTheme이 themeMode + 시스템 설정을 종합해 실제 화면 상태로 동기화.
      // toggleDarkMode는 visible 상태(darkMode) 기준으로 반대로 explicit 전환한다
      // — themeMode가 'system'이어도 사용자가 보는 상태에서 명확히 뒤집힌다.
      darkMode: false, // useTheme에서 실시간 업데이트
      toggleDarkMode: () =>
        set((s) => ({
          themeMode: s.darkMode ? 'light' : 'dark',
        })),

      // ── M-2: 노선·정류장 검색 오버레이 ───────────────────────────────
      // searchOpen은 세션 전용(persist 제외) — 새로고침 시 항상 닫힌 상태로 시작.
      searchOpen: false,
      setSearchOpen: (v) => set({ searchOpen: v }),

      // 최근 검색: { type, id, label, sub } 최대 5건, 최신이 앞. persist 대상.
      recentSearches: [],
      addRecentSearch: (entry) =>
        set((s) => {
          const filtered = s.recentSearches.filter(
            (r) => !(r.type === entry.type && r.id === entry.id)
          )
          return { recentSearches: [entry, ...filtered].slice(0, 5) }
        }),
      removeRecentSearch: (entry) =>
        set((s) => ({
          recentSearches: s.recentSearches.filter(
            (r) => !(r.type === entry.type && r.id === entry.id)
          ),
        })),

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
        selectedMode: state.selectedMode,
        selectedSubwayStation: state.selectedSubwayStation,
        selectedBusStation: state.selectedBusStation,
        selectedBusDirection: state.selectedBusDirection,
        selectedShuttleCampus: state.selectedShuttleCampus,
        pwaBannerDismissedAt: state.pwaBannerDismissedAt,
        busStationAutoMode: state.busStationAutoMode,
        recentSearches: state.recentSearches,
      }),
    }
  )
)

export default useAppStore
