# 운영 절차

접속 정보와 key 의 값은 적지 않는다. 운영 값은 Railway 와 Vercel 의 환경 변수에 있고, 변수의 뜻과 발급처는 `backend/.env.example`, `frontend/.env.example` 에 있다.

## 배포와 롤백

- main 에 push 하면 Vercel 이 frontend 를, Railway 가 backend 를 자동 배포한다.
- backend 는 `backend/entrypoint.sh` 가 `backend/migrate.py` 를 실행해 DB 연결을 확인한 뒤 uvicorn 을 띄운다. 스키마는 바꾸지 않는다.
- 롤백은 Vercel, Railway 대시보드에서 이전 배포를 다시 올리거나 revert 커밋을 push 한다. DB 변경은 함께 되돌아가지 않는다.
- backend 주소는 `frontend/vercel.json` 의 rewrites 와 `frontend/vite.config.js` 의 proxy 두 곳에 있다.

## 운영 DB 변경

1. `scripts/` 에 `prod_migration_YYYYMMDD_설명.sql` 을 만든다. 여러 번 실행해도 같은 결과가 나오게 쓰고, 머리 주석에 되돌리는 방법을 적는다.
2. 로컬 docker DB 에 적용해 확인한다. `scripts/schema.sql` 은 id 를 직접 넣어 시드하므로 INSERT 전에 시퀀스를 `setval` 로 맞춘다.
3. `scripts/schema.sql` 에도 같은 변경을 반영한다.
4. 사용자 승인을 받은 뒤 운영 DB 에 직접 실행한다. 자동 실행되지 않는다. 모델이 새 컬럼을 읽는다면 backend 배포보다 먼저 적용한다.
5. 시간표나 정류장을 바꿨다면 관련 Redis 키가 갱신됐는지 확인한다. 정적 캐시는 새벽 `cache_rewarm` 작업이 다시 채운다.

## 증상별 확인

| 증상 | 먼저 볼 것 | 조치 |
|---|---|---|
| 버스 실시간이 모두 비어 있음 | Discord 의 GBIS 한도 알림, 수집 중단 알림 | 한도 소진이면 다음 날까지 시간표로 표시된다. 연결 실패가 이어지면 `DATA_GO_KR_PROXY` 를 검토한다 |
| 추가 정류장만 도착 정보가 없음 | Redis `gbis:board_calls:{날짜}` 가 `BUS_BOARD_DAILY_LIMIT` 를 넘었는지 | 다음 날까지 시간표로 표시된다. 자주 넘으면 상한과 수집기 몫을 함께 다시 정한다 |
| 지도의 노선 길이나 정류장이 실제와 다름 | 노선 개편 여부 | `python3 scripts/export_bus_network.py` 를 돌려 결과를 커밋한다 |
| 한 노선만 실시간이 없음 | `bus_realtime_targets` 에 노선과 정류장 조합이 있는지 | 없으면 migration 으로 추가한다 |
| 버스와 날씨, 대기질이 함께 멈춤 | `DATA_GO_KR_SERVICE_KEY` 의 만료와 활용 신청 상태 | 한 key 를 여러 API 가 함께 쓴다 |
| 돌발상황 배너가 안 나옴 | `ITS_API_KEY` | data.go.kr key 와 체계가 다르다. 서로 바꿔 넣지 않는다 |
| 학식이 비어 있음 | 학교 식단 뷰어의 경로 변경 여부, `backend/app/services/cafeteria.py` 로그 | 파서를 고친다 |
| 배포했는데 옛 화면이 보임 | Vercel 배포 완료 여부, `frontend/public/sw.js` 의 `BUILD_ID` 가 새 값인지 | 캐시 이름은 빌드마다 자동으로 바뀐다. 앱을 완전히 닫았다가 다시 연다 |
| 이력이 두 번씩 쌓임 | 스케줄러가 도는 인스턴스 수 | 하나만 남기고 `DISABLE_SCHEDULER=1` 로 둔다 |

## 접속 정보가 노출됐을 때

1. Railway 나 발급처에서 해당 값을 바로 새로 발급한다. 파일이나 커밋을 지우는 것만으로는 부족하다.
2. 환경 변수를 바꾸고 다시 배포한다.
3. 로컬 `env.txt` 와 `backend/.env` 를 새 값으로 바꾼다.
