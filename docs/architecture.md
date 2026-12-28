# 구조

정왕동 통학에 필요한 교통 정보를 여러 외부 API 와 시드 시간표에서 모아 한 화면에 보여준다. 자주 바뀌지 않는 구조만 적는다. 세부 동작은 코드의 docstring 을 본다.

```
브라우저 PWA
  Vercel (frontend)
    /api/* 요청을 rewrite
      Railway (backend, FastAPI + APScheduler)
        PostgreSQL   시간표, 정류장, 수집 이력
        Redis        실시간 값과 응답 캐시
        외부 API     GBIS, 서울 지하철, 기상청, 카카오, TMAP, 학교 홈페이지 등
  Prometheus, Grafana 가 backend 지표를 수집
```

## 어디에 무엇이 있나

| 찾는 것 | 위치 |
|---|---|
| HTTP endpoint | `backend/app/api/` (도메인별 파일, 등록은 `backend/app/main.py`) |
| 비즈니스 로직 | `backend/app/services/` |
| 외부 API 호출과 파싱 | `backend/app/services/external/` |
| 주기 작업 | `backend/app/core/scheduler.py` |
| 캐시, 설정, 인증, 달력 | `backend/app/core/` |
| 테이블 정의 | `scripts/schema.sql`, `backend/app/models/` |
| 응답 형식 | `backend/app/schemas/` (공통 envelope 는 `common.py` 의 `ApiResponse`) |
| 화면 라우팅 | `frontend/src/App.jsx` 의 `Page` (라우터 라이브러리 없음, 이동은 `frontend/src/lib/nav.js`) |
| 화면별 컴포넌트 | `frontend/src/components/` 의 `home`, `transit`, `meal`, `notices`, `more` |
| 지도 | `frontend/src/components/map/` (바탕 지도는 `useMap.js`, 근거는 [0007](decisions/0007-map-without-key.md)) |
| 정류장과 장소 목록 | `frontend/src/data/stops.js` |
| 공용 UI 부품 | `frontend/src/components/kit/` |
| API 호출 | `frontend/src/hooks/useApi.js` 와 도메인별 hook |
| 도착 시간 표시 규칙 | `frontend/src/components/transit/format.js`, `frontend/src/utils/eta.js` |
| service worker | `frontend/public/sw.js` |
| 정류소 번호, 노선 길, 정류장 순서 | `backend/app/data/bus_network.json`, `frontend/src/data/routes/` (`scripts/export_bus_network.py` 가 만든다) |
| 지표와 대시보드 | `infra/` |

## 데이터가 화면에 닿는 두 경로

요청 경로(cache-aside): 요청이 오면 Redis 를 먼저 보고, 없으면 DB 나 외부 API 에서 채운다. 학식, 날씨, 셔틀 시간표가 이 방식이다. cron 이 빠져도 다음 요청이 복구한다.

수집 경로: 스케줄러만 외부 API 를 부르고 요청은 Redis 를 읽기만 한다. 버스 실시간 도착이 대표적이다. `bus_collector.py` 가 GBIS 를 폴링해 `bus:arrivals:*` 에 쓴다. 밤 구간에는 사용자가 보고 있는 정류장만 폴링한다. 구간은 `backend/app/core/config.py` 의 `BUS_ON_DEMAND_START`, `BUS_ON_DEMAND_END` 에 있다.

키별 수명은 [cache-lifetimes.md](cache-lifetimes.md) 에 있다.

## 지켜야 할 경계

- 사용자 요청 처리 중에 GBIS 도착 정보를 직접 부르지 않는다. 일일 호출 한도가 있고 `gbis_quota.py` 가 남은 횟수를 감시한다. 수집하지 않는 정류장의 전광판만 예외이고 하루 상한이 있다. 근거는 [0006](decisions/0006-stop-board-on-view.md) 다.
- 브라우저는 외부 교통 API 를 직접 부르지 않는다. 항상 `/api/v1` 을 거친다.
- 스케줄러는 인스턴스 하나에서만 돈다. 다른 인스턴스와 로컬에서는 `DISABLE_SCHEDULER=1` 을 쓴다. 두 곳에서 돌면 이력이 중복된다.
- 실시간 대상 판정은 `bus_realtime_targets` 하나만 본다. 근거는 [0004](decisions/0004-realtime-target-per-stop.md) 다.
- 외부 API 파싱은 `external/` 안에서 끝낸다. 서비스 계층은 정리된 값만 받는다.
- `backend/alembic/` 은 쓰지 않는다. 근거는 [0002](decisions/0002-manual-sql-migration.md) 다.
