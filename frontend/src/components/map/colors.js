// 지도 위 선과 배지의 색. 지도 타일 위에서는 테마와 관계없이 같은 색을 쓴다.
const ROUTE = { express: '#d23f35', trunk: '#2f6fd6', local: '#3b8f3d' }
const EXPRESS = ['3400', '3401', '5200', '6502']
const TRUNK = ['20-1', '5602']

export const routeMapColor = (no) => (EXPRESS.includes(no) ? ROUTE.express : TRUNK.includes(no) ? ROUTE.trunk : ROUTE.local)

export const SUBWAY_BADGE = {
  '4호선': { text: '4', color: '#1f7fb8', ink: '#fff' },
  수인분당선: { text: '수인분당', color: '#f5b100', ink: '#1c1e21' },
  서해선: { text: '서해', color: '#75bf43', ink: '#1c1e21' },
}

export const ROAD_COLOR = { free: '#1f8a5f', slow: '#e0992a', jam: '#d93a32' }
