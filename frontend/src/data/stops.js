// 정류소 번호 하나가 정류장 하나다. 이름이 같아도 번호가 다르면 타는 방향이 다르므로 묶지 않는다.
// 번호, 방향, 좌표는 GBIS 노선 정보를 따른다(src/data/routes, scripts/export_bus_network.py).

/** 화면에서 고르는 장소. 순서가 곧 표시 순서다. */
export const PLACES = [
  { name: '한국공학대', stops: ['25701', '25681', 'shuttle-campus', 'shuttle-campus2'] },
  { name: '이마트', stops: ['25173', '25174', '25779', '25680'] },
  { name: '정왕역', stops: ['subway-jeongwang', 'shuttle-station', 'shuttle-station2', '25198', '25835'] },
  { name: '시흥터미널', stops: ['25854'] },
  { name: '시흥시청역', stops: ['25484', 'subway-siheung'] },
  { name: '서울', stops: ['22851', 'seoul'] },
]

export const STOPS = {
  25701: { name: '한국공학대학교', toward: '정왕역, 시흥시청역 방면', across: '25681', lat: 37.34098, lng: 126.73078, routes: ['시흥33', '20-1', '11-A'] },
  25681: { name: '한국공학대학교', toward: '오이도, 정왕동 방면', across: '25701', lat: 37.34172, lng: 126.73093, routes: ['시흥33', '99-2', '11-A', '20-1'] },
  25173: { name: '이마트', toward: '서울, 월곶 방면', across: '25174', lat: 37.34583, lng: 126.73848, routes: ['시흥1', '3401', '6502', '3400', '5200', '99-2', '5602', '26-1'] },
  25174: { name: '이마트', toward: '구로, 정왕동 방면', across: '25173', lat: 37.34605, lng: 126.73728, routes: ['5602', '시흥1', '99-2', '5200'] },
  25779: { name: '이마트', toward: '정왕역, 시흥시청역 방면', across: '25680', lat: 37.34572, lng: 126.73532, routes: ['시흥33', '20-1', '11-A'] },
  25680: { name: '이마트', toward: '한국공학대 방면', across: '25779', lat: 37.3465, lng: 126.73572, routes: ['시흥33', '26-1', '3400', '11-A', '20-1'] },
  25198: { name: '정왕역', toward: '버스', lat: 37.35112, lng: 126.7416, routes: ['26-1', '11-A'] },
  25835: { name: '정왕역환승센터', toward: '버스', lat: 37.35145, lng: 126.74312, routes: ['20-1', '26-1', '11-A'] },
  25854: { name: '한국공학대.시흥터미널', toward: '서울, 월곶 방면', lat: 37.34247, lng: 126.73512, routes: ['3400', '5200', '99-2', '26-1'] },
  25484: { name: '시흥시청역', toward: '한국공학대, 이마트 방면', lat: 37.3822, lng: 126.80585, routes: ['시흥33', '5602', '3401'] },
  22851: { name: '사당역 14번 출구', toward: '시흥 방면', lat: 37.47653, lng: 126.98343, routes: ['3400', '6502'] },
  // direction 은 셔틀 API 의 방향 번호다.
  'shuttle-campus': { kind: 'shuttle', name: '셔틀 승차장', toward: '정왕역행, 시흥비즈니스센터 앞', direction: 1, lat: 37.33935, lng: 126.732796 },
  'shuttle-campus2': { kind: 'shuttle', name: '셔틀 승차장', toward: '제2캠퍼스행, 산학융합관 앞', direction: 2, lat: 37.338833, lng: 126.733782 },
  'shuttle-station': { kind: 'shuttle', name: '셔틀 승차장', toward: '본캠행, 정왕역 1번 출구 쪽', direction: 0, lat: 37.351133, lng: 126.742042 },
  // 제2캠행 가운데 정왕역에서 출발하는 편만 여기에 선다.
  'shuttle-station2': { kind: 'shuttle', name: '셔틀 승차장', toward: '제2캠퍼스행, 정왕역 꽃집 앞', direction: 2, fromStation: true, lat: 37.350833, lng: 126.742838 },
  'subway-jeongwang': { kind: 'subway', name: '정왕역', toward: '4호선, 수인분당선', station: '정왕', lines: ['4호선', '수인분당선'], lat: 37.351817, lng: 126.742754 },
  'subway-siheung': { kind: 'subway', name: '시흥시청역', toward: '서해선', station: '시흥시청', lines: ['서해선'], lat: 37.38166, lng: 126.80588 },
  seoul: {
    kind: 'departures',
    name: '서울 출발 시간표',
    toward: '시흥 방면',
    departures: [
      { route: '3400', from: '강남역' },
      { route: '6502', from: '사당역' },
      { route: '5602', from: '구로디지털단지역' },
      { route: '3401', from: '석수역' },
    ],
  },
}

export const DEFAULT_STOP = '25701'

export const getStop = (id) => (STOPS[id] ? { id, kind: 'bus', ...STOPS[id] } : null)

export const isStop = (id) => Object.hasOwn(STOPS, id)

export const placeOf = (id) => PLACES.find((p) => p.stops.includes(id))?.name ?? PLACES[0].name

/** 화면에 적는 정류소 번호. 버스 정류장에만 있다. */
export const arsLabel = (id) => (/^\d{5}$/.test(id) ? id : null)

// 예전 버전이 저장한 정류장 이름과 GBIS 정류장 id
const LEGACY = {
  한국공학대: '25701', 시화터미널: '25854', 이마트: '25173', '이마트 25174': '25174', 시흥시청: '25484', 서울: 'seoul',
  224000639: '25701', 224000861: '25854', 224000513: '25173', 224000567: '25174', 224000586: '25484',
}

export const toStopId = (value) => (isStop(value) ? value : (LEGACY[value] ?? null))
