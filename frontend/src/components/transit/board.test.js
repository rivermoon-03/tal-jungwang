import { describe, expect, it } from 'vitest'
import { buildBoard, busyRange, departuresOf, destLabel, nearestArrival } from './board'

const bus = (seconds, extra = {}) => ({ seconds, stops_away: 3, crowded: 1, seats: -1, plate: '3289', ...extra })
const known = ['시흥33', '5602', '3400']
const at = (h, m = 0) => h * 60 + m

describe('buildBoard', () => {
  const board = {
    realtime_available: true,
    routes: [
      { route_no: '5602', destination: '구로디지털단지역(중)', stop_seq: 1, buses: [] },
      { route_no: '시흥33', destination: '시흥시청역', stop_seq: 26, buses: [bus(720), bus(239)] },
      { route_no: '25', destination: '정왕역', stop_seq: 22, buses: [bus(60)] },
      { route_no: '3400', destination: '삼성서초역삼세무서', stop_seq: 1, buses: [] },
    ],
    departures: [{ route_no: '5602', times: ['17:20', '17:40', '23:50', '00:10'] }],
  }

  it('받은 뒤 흐른 시간을 빼고 분은 내림한다', () => {
    const { rows } = buildBoard(board, { nowMin: at(17, 20), ageSec: 0, known })
    const live = rows.find((r) => r.route === '시흥33')
    expect([live.main, live.next, live.position]).toEqual(['3분', '12분', '3정거장 전'])
    const later = buildBoard(board, { nowMin: at(17, 22), ageSec: 149, known }).rows.find((r) => r.route === '시흥33')
    expect(later.main).toBe('곧 도착')
  })

  it('오는 차가 없으면 이 정류장의 시간표를 쓴다', () => {
    const { rows } = buildBoard(board, { nowMin: at(17, 20), known })
    expect(rows[0]).toMatchObject({ route: '5602', kind: 'timetable', main: '지금 출발', next: '17:40', dest: '구로디지털단지역' })
  })

  it('정보가 없는 노선과 모르는 노선을 따로 준다', () => {
    const { quiet, others } = buildBoard(board, { nowMin: at(17, 20), known })
    expect(quiet.map((r) => r.route)).toEqual(['3400'])
    expect(others.map((r) => r.route)).toEqual(['25'])
  })

  it('갱신이 끊기면 곧 도착으로 굳지 않고 시간표로 바꾼다', () => {
    const { down, rows } = buildBoard(board, { nowMin: at(18, 20), ageSec: 3600, known, fallbackRoutes: ['시흥33'] })
    expect(down).toBe(true)
    expect(rows.map((r) => [r.route, r.kind])).toEqual([['5602', 'timetable']])
  })

  it('도착 예정에서 1분 넘게 지난 버스는 뺀다', () => {
    const one = { ...board, routes: [{ route_no: '시흥33', destination: '시흥시청역', stop_seq: 26, buses: [bus(20), bus(700)] }] }
    const [row] = buildBoard(one, { nowMin: at(17, 20), ageSec: 100, known }).rows.filter((r) => r.route === '시흥33')
    expect(row.buses).toHaveLength(1)
    expect(row.main).toBe('10분')
  })

  it('실시간을 못 받으면 서는 노선 이름은 남긴다', () => {
    const down = { realtime_available: false, routes: [], departures: board.departures }
    const { rows, quiet } = buildBoard(down, { nowMin: at(17, 20), known, fallbackRoutes: ['시흥33', '5602'] })
    expect(rows.map((r) => r.route)).toEqual(['5602'])
    expect(quiet.map((r) => r.route)).toEqual(['시흥33'])
  })
})

it('첫차 전이라 GBIS 가 빈 목록을 주면 서는 노선과 시간표의 행선지를 채운다', () => {
  const early = { realtime_available: true, routes: [], departures: [{ route_no: '5602', times: ['05:30'] }] }
  const { down, rows, quiet } = buildBoard(early, { nowMin: at(4, 30), known, fallbackRoutes: ['5602', '시흥33'] })
  expect(down).toBe(false)
  expect(rows[0]).toMatchObject({ route: '5602', main: '05:30', dest: '구로디지털단지역' })
  expect(quiet.map((r) => r.route)).toEqual(['시흥33'])
})

it('종점 이름을 줄이고 모르는 이름은 그대로 둔다', () => {
  expect(destLabel('한국공학대학교.시흥터미널')).toBe('시흥터미널')
  expect(destLabel('정왕동버스차고지')).toBe('정왕동버스차고지')
})

it('가까운 기록을 찾고 너무 멀면 없다고 한다', () => {
  const log = [['16:50', '1', 1], ['17:09', '2', 3]]
  expect(nearestArrival(log, '17:12')).toEqual(['17:09', '2', 3])
  expect(nearestArrival(log, '18:00')).toBeNull()
})

it('표본이 적은 구간은 붐비는 시간에서 뺀다', () => {
  const p = (hour, minute, ratio, reliable = true) => ({ hour, minute, ratio, reliable })
  expect(busyRange([p(8, 0, 0.9, false), p(17, 0, 0.5), p(17, 30, 0.6), p(18, 0, 0.6), p(19, 0, 0.1)])).toEqual([at(17), at(18, 30)])
  expect(busyRange([p(17, 0, 0.1)])).toBeNull()
})

it('아침과 저녁이 따로 붐비면 더 심한 쪽만 적는다', () => {
  const p = (hour, ratio) => ({ hour, minute: 0, ratio, reliable: true })
  expect(busyRange([p(8, 0.6), p(12, 0.02), p(18, 0.5)])).toEqual([at(8), at(8, 30)])
})

it('전날 운행의 심야편은 전날 기준으로 센다', () => {
  const board = { departures: [{ route_no: '3400', times: ['23:50', '00:30'], previous_day: true }, { route_no: '5602', times: ['05:30'], previous_day: false }] }
  expect(departuresOf(board, 10).map((d) => d.now)).toEqual([1450, 10])
})
