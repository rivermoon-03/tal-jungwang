# 문서 목록

오래 유효한 지식만 이 폴더에 둔다. 작업 계획과 조사 자료는 로컬 전용인 `plans/` 에 둔다.

| 문서 | 읽을 때 |
|---|---|
| [architecture.md](architecture.md) | 어디를 고쳐야 할지 찾을 때 |
| [mistakes.md](mistakes.md) | 시각, 반올림, 캐시, 폴백, 반응형 코드를 고치기 전 |
| [cache-lifetimes.md](cache-lifetimes.md) | TTL, cron 간격, Cache-Control 을 바꿀 때 |
| [runbook.md](runbook.md) | 배포, 운영 DB 변경, 장애 대응 |
| [play-store.md](play-store.md) | Play Store 에 올릴 때 |

## 결정 기록

파일 하나에 결정 하나를 적는다. 상태, 배경, 결정, 버린 안, 결과 순서로 쓴다. 결정이 바뀌면 옛 파일의 상태에 대체한 파일을 적고 새 파일을 만든다.

| 결정 | 내용 |
|---|---|
| [0001](decisions/0001-bus-safety-margin.md) | 버스 실시간 도착을 조금 일찍 보여준다 |
| [0002](decisions/0002-manual-sql-migration.md) | 스키마 변경은 수동 SQL 로 한다 |
| [0003](decisions/0003-schedule-periods.md) | 셔틀 시즌은 DB 날짜 범위로 정한다 |
| [0004](decisions/0004-realtime-target-per-stop.md) | 버스 실시간 여부는 노선과 정류장 조합으로 정한다 |
| [0005](decisions/0005-crowding-ratio.md) | 버스 혼잡도는 평균 대신 혼잡 비율로 표시한다 |
| [0006](decisions/0006-stop-board-on-view.md) | 추가 정류장의 도착 정보는 볼 때만 조회한다 |
| [0007](decisions/0007-map-without-key.md) | 지도는 키가 필요 없는 OpenFreeMap 을 쓴다 |

다른 폴더의 문서: `frontend/DESIGN.md`(디자인 기준), `android/widget/README.md`(Android 위젯).
