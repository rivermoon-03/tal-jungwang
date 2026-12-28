-- ============================================================
-- prod 직접 적용 마이그레이션: 5602 구로행의 이마트 승차 정류장 정정
--
-- 배경: 구로행 시간표와 실시간이 이마트 25173(224000513) 에 묶여 있었다.
--   GBIS getBusRouteStationListv2(routeId 216000047) 의 순서는
--   1번 이마트 25174(224000567) 출발, 61번 구로디지털단지역 회차,
--   122번 이마트 25173, 123번 한국공학대.시흥터미널 도착이다.
--   25173 에 서는 5602 는 시흥터미널로 들어오는 차라 구로로 가지 않는다.
--
-- 내용
--   구로행(하교) 시간표와 승차 문구를 25174 로 옮긴다. 기점이라 실시간 예측은 없다.
--   25173 의 실시간은 시흥터미널행(등교) 으로 바꾼다. 이미 쌓인 도착, 혼잡 이력도
--   실제 방향인 등교 노선으로 옮긴다. 통계는 03:30 작업이 다시 계산한다.
--
-- 적용: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/prod_migration_20261229_5602_boarding_stop.sql
-- 적용 후: Redis 'bus:station_meta:*', 'bus:stations', 'bus:arrivals:2', 'bus:prev:224000513',
--   'bus:timetable:*', 'bus:stats:*', 'bus:commute*', 'map:markers' 삭제.
-- 재실행 안전: 모든 문장이 결과 상태를 조건으로 쓴다.
-- 롤백: 아래 UPDATE 의 정류장(25174 -> 25173) 과 노선(등교 -> 하교) 을 뒤집는다. 이력은
--   (등교, 25173) 조합이 이 마이그레이션 전에 0건이라 전부 되돌려도 섞이지 않는다.
-- ============================================================

BEGIN;

CREATE TEMP TABLE fix5602 ON COMMIT DROP AS
SELECT
    (SELECT id FROM bus_routes WHERE route_number = '5602' AND category = '하교') AS out_route,
    (SELECT id FROM bus_routes WHERE route_number = '5602' AND category = '등교') AS in_route,
    (SELECT id FROM bus_stops WHERE gbis_station_id = '224000513') AS stop_25173,
    (SELECT id FROM bus_stops WHERE gbis_station_id = '224000567') AS stop_25174;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM fix5602
               WHERE out_route IS NULL OR in_route IS NULL OR stop_25173 IS NULL OR stop_25174 IS NULL) THEN
        RAISE EXCEPTION '5602 노선이나 이마트 정류장을 찾지 못했다';
    END IF;
END $$;

UPDATE bus_stops
SET name = '이마트', sub_name = '정왕동, 구로 방면', lat = 37.346050, lng = 126.737283
WHERE gbis_station_id = '224000567';

UPDATE bus_timetable_entries e
SET stop_id = f.stop_25174
FROM fix5602 f
WHERE e.route_id = f.out_route AND e.stop_id = f.stop_25173;

INSERT INTO bus_stop_routes (bus_stop_id, bus_route_id)
SELECT stop_25174, out_route FROM fix5602
UNION ALL
SELECT stop_25173, in_route FROM fix5602
ON CONFLICT DO NOTHING;

DELETE FROM bus_stop_routes sr
USING fix5602 f
WHERE sr.bus_stop_id = f.stop_25173 AND sr.bus_route_id = f.out_route;

DELETE FROM bus_information_sources s
USING bus_commute_contexts c, fix5602 f
WHERE s.context_id = c.id AND c.bus_route_id = f.out_route
  AND s.bus_stop_id = f.stop_25173 AND s.source_type = 'realtime';

UPDATE bus_information_sources s
SET bus_stop_id = f.stop_25174
FROM bus_commute_contexts c, fix5602 f
WHERE s.context_id = c.id AND c.bus_route_id = f.out_route
  AND s.bus_stop_id = f.stop_25173 AND s.source_type = 'timetable';

DELETE FROM bus_realtime_targets t
USING fix5602 f
WHERE t.bus_route_id = f.out_route AND t.bus_stop_id = f.stop_25173;

INSERT INTO bus_realtime_targets (bus_route_id, bus_stop_id, travel_direction, enabled)
SELECT in_route, stop_25173, 'to-school', TRUE FROM fix5602
ON CONFLICT (bus_route_id, bus_stop_id, travel_direction) DO UPDATE SET enabled = TRUE;

UPDATE map_marker_routes m
SET outbound_stop_id = CASE WHEN outbound_stop_id = f.stop_25173 THEN f.stop_25174 ELSE outbound_stop_id END
FROM fix5602 f
WHERE m.route_number = '5602' AND m.outbound_stop_id = f.stop_25173;

UPDATE bus_arrival_history h
SET route_id = f.in_route
FROM fix5602 f
WHERE h.route_id = f.out_route AND h.stop_id = f.stop_25173;

UPDATE bus_crowding_logs l
SET route_id = f.in_route
FROM fix5602 f
WHERE l.route_id = f.out_route AND l.stop_id = f.stop_25173;

DELETE FROM bus_arrival_stats s
USING fix5602 f
WHERE s.route_id = f.out_route AND s.stop_id = f.stop_25173;

DELETE FROM bus_crowding_stats s
USING fix5602 f
WHERE s.route_id = f.out_route AND s.stop_id = f.stop_25173;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM bus_timetable_entries e, fix5602 f
               WHERE e.route_id = f.out_route AND e.stop_id = f.stop_25173)
       OR NOT EXISTS (SELECT 1 FROM bus_timetable_entries e, fix5602 f
                      WHERE e.route_id = f.out_route AND e.stop_id = f.stop_25174 AND e.day_type = 'weekday')
       OR EXISTS (SELECT 1 FROM bus_realtime_targets t, fix5602 f
                  WHERE t.bus_route_id = f.out_route AND t.bus_stop_id = f.stop_25173) THEN
        RAISE EXCEPTION '5602 승차 정류장 정정 결과가 예상과 다르다';
    END IF;
END $$;

COMMIT;
