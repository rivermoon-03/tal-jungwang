-- ============================================================
-- prod 직접 적용 마이그레이션: 2026학년도 겨울방학 셔틀버스 시간표
--
-- 배경: 마지막 운행 기간이 '2026학년도 2학기'(~2026-12-22)에서 끝나
--   12/23 부터 GET /api/v1/shuttle/schedule 이 NO_SCHEDULE 을 돌려준다.
--
-- 출처: https://www.tukorea.ac.kr/tukorea/1136/subview.do 의 셔틀버스 시간표 PDF
--   (2026-12-22 작성) 1쪽 '방학중 셔틀버스 시간표'. 평일만 운행한다.
--
-- 기간: PDF 에 날짜가 없다. 시작은 2학기 종료 다음 날(계절학기 시작일과 같다),
--   끝은 1학기 개강(2027-03-02) 전 평일이 모두 들어가는 2027-02-28 로 잡았다.
--
-- 등교 17시 이후는 하교 버스의 회차편이라 PDF 에 시각이 없다. 기존 관례대로
--   학교 출발 + 8분으로 넣는다. PDF 는 막차를 '~53분' 으로만 적었다.
--
-- 적용: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/prod_migration_20261228_winter_vacation_shuttle.sql
-- 적용 후: Redis 'shuttle:period:*', 'shuttle:periods:*', 'shuttle:entries:*' 삭제 또는 백엔드 재시작.
-- 재실행 안전: 기간은 WHERE NOT EXISTS, 엔트리는 선삭제 후 재삽입.
-- 롤백: DELETE FROM schedule_periods WHERE name = '2026학년도 겨울방학'; (엔트리는 CASCADE)
-- ============================================================

BEGIN;

INSERT INTO schedule_periods (period_type, name, start_date, end_date, priority, notice_message)
SELECT 'VACATION', '2026학년도 겨울방학', DATE '2026-12-23', DATE '2027-02-28', 110,
       '정왕역~본교 소요 약 10분 · 퇴근시간대 20~30분'
WHERE NOT EXISTS (SELECT 1 FROM schedule_periods WHERE name = '2026학년도 겨울방학');

DELETE FROM shuttle_timetable_entries
WHERE schedule_period_id IN (SELECT id FROM schedule_periods WHERE name = '2026학년도 겨울방학');

-- 정왕역에서 본교 (등교) 방향, direction 0
INSERT INTO shuttle_timetable_entries (schedule_period_id, shuttle_route_id, day_type, departure_time, note, variant)
SELECT p.id, r.id, 'weekday', v.dt, v.note, NULL
FROM schedule_periods p
CROSS JOIN (SELECT id FROM shuttle_routes WHERE direction=0 ORDER BY id LIMIT 1) r
CROSS JOIN (VALUES
    (TIME '08:41', NULL::varchar), (TIME '08:50', NULL), (TIME '09:00', NULL), (TIME '09:05', NULL),
    (TIME '09:15', NULL), (TIME '09:20', NULL), (TIME '09:30', NULL), (TIME '09:40', NULL),
    (TIME '10:00', NULL), (TIME '10:10', NULL), (TIME '10:20', NULL), (TIME '10:40', NULL),
    (TIME '11:00', NULL), (TIME '11:10', NULL), (TIME '11:30', NULL), (TIME '11:50', NULL),
    (TIME '12:10', NULL), (TIME '12:30', NULL), (TIME '12:50', NULL), (TIME '13:00', NULL),
    (TIME '13:10', NULL), (TIME '13:30', NULL), (TIME '13:50', NULL), (TIME '14:10', NULL),
    (TIME '14:30', NULL), (TIME '14:50', NULL), (TIME '15:10', NULL), (TIME '15:20', NULL),
    (TIME '15:30', NULL), (TIME '16:00', NULL), (TIME '16:10', NULL), (TIME '16:20', NULL),
    (TIME '16:40', NULL), (TIME '17:08', '회차편 · 학교 17:00 출발'), (TIME '17:28', '회차편 · 학교 17:20 출발'), (TIME '17:48', '회차편 · 학교 17:40 출발'),
    (TIME '17:58', '회차편 · 학교 17:50 출발'), (TIME '18:08', '회차편 · 학교 18:00 출발'), (TIME '18:28', '회차편 · 학교 18:20 출발'), (TIME '18:48', '회차편 · 학교 18:40 출발'),
    (TIME '18:58', '회차편 · 학교 18:50 출발'), (TIME '19:08', '회차편 · 학교 19:00 출발'), (TIME '19:28', '회차편 · 학교 19:20 출발'), (TIME '19:48', '회차편 · 학교 19:40 출발 (막차)')
) AS v(dt, note)
WHERE p.name = '2026학년도 겨울방학';

-- 본교에서 정왕역 (하교) 방향, direction 1
INSERT INTO shuttle_timetable_entries (schedule_period_id, shuttle_route_id, day_type, departure_time, note, variant)
SELECT p.id, r.id, 'weekday', v.dt, v.note, NULL
FROM schedule_periods p
CROSS JOIN (SELECT id FROM shuttle_routes WHERE direction=1 ORDER BY id LIMIT 1) r
CROSS JOIN (VALUES
    (TIME '09:00', NULL::varchar), (TIME '09:10', NULL), (TIME '09:20', NULL), (TIME '09:30', NULL),
    (TIME '10:00', NULL), (TIME '10:10', NULL), (TIME '10:30', NULL), (TIME '10:50', NULL),
    (TIME '11:00', NULL), (TIME '11:20', NULL), (TIME '11:40', NULL), (TIME '12:00', NULL),
    (TIME '12:20', NULL), (TIME '12:40', NULL), (TIME '12:50', NULL), (TIME '13:00', NULL),
    (TIME '13:20', NULL), (TIME '13:40', NULL), (TIME '14:00', NULL), (TIME '14:20', NULL),
    (TIME '14:40', NULL), (TIME '15:00', NULL), (TIME '15:10', NULL), (TIME '15:20', NULL),
    (TIME '15:40', NULL), (TIME '16:00', NULL), (TIME '16:10', NULL), (TIME '16:30', NULL),
    (TIME '16:40', NULL), (TIME '17:00', NULL), (TIME '17:20', NULL), (TIME '17:40', NULL),
    (TIME '17:50', NULL), (TIME '18:00', NULL), (TIME '18:20', NULL), (TIME '18:40', NULL),
    (TIME '18:50', NULL), (TIME '19:00', NULL), (TIME '19:20', NULL), (TIME '19:40', NULL),
    (TIME '20:00', '막차')
) AS v(dt, note)
WHERE p.name = '2026학년도 겨울방학';

-- 본교에서 제2캠퍼스 방향, direction 2
INSERT INTO shuttle_timetable_entries (schedule_period_id, shuttle_route_id, day_type, departure_time, note, variant)
SELECT p.id, r.id, 'weekday', v.dt, v.note, NULL
FROM schedule_periods p
CROSS JOIN (SELECT id FROM shuttle_routes WHERE direction=2 ORDER BY id LIMIT 1) r
CROSS JOIN (VALUES
    (TIME '09:00', '정왕역 09:00 출발 (서문 경유)'::varchar), (TIME '11:40', NULL), (TIME '14:50', NULL), (TIME '16:20', NULL),
    (TIME '17:20', NULL)
) AS v(dt, note)
WHERE p.name = '2026학년도 겨울방학';

-- 제2캠퍼스에서 본교 방향, direction 3
INSERT INTO shuttle_timetable_entries (schedule_period_id, shuttle_route_id, day_type, departure_time, note, variant)
SELECT p.id, r.id, 'weekday', v.dt, v.note, NULL
FROM schedule_periods p
CROSS JOIN (SELECT id FROM shuttle_routes WHERE direction=3 ORDER BY id LIMIT 1) r
CROSS JOIN (VALUES
    (TIME '09:35', NULL::varchar), (TIME '12:10', NULL), (TIME '15:10', '정왕역 도착'), (TIME '16:40', NULL),
    (TIME '17:40', '오이도역 도착')
) AS v(dt, note)
WHERE p.name = '2026학년도 겨울방학';

DO $$
BEGIN
    IF (SELECT count(*) FROM shuttle_timetable_entries e JOIN schedule_periods p ON p.id = e.schedule_period_id
        WHERE p.name = '2026학년도 겨울방학') <> 95 THEN
        RAISE EXCEPTION '겨울방학 셔틀 엔트리 수가 예상과 다르다';
    END IF;
END $$;

COMMIT;
