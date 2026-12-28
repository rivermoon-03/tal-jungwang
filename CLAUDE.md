# 탈:정왕 (tal-jungwang)

정왕동 한국공학대학교와 경기과기대 학생을 위한 교통 정보 PWA다. 버스, 지하철, 셔틀 도착과 시간표가 중심이고 공지, 학식, 날씨를 함께 보여준다.

이 파일은 지도다. 상세 내용은 아래 문서에 있고, 여기에는 모든 작업에 필요한 것만 200줄 이내로 둔다. AGENTS.md 는 이 파일을 가리키는 symlink 이므로 CLAUDE.md 만 고친다.

## 어디를 읽을까

| 하려는 일 | 읽을 문서 |
|---|---|
| 구조와 데이터 흐름 파악 | `docs/architecture.md` |
| 시각, 반올림, 캐시, 폴백, 반응형 코드 수정 | `docs/mistakes.md` 의 해당 절 |
| Redis TTL, cron 간격, Cache-Control 변경 | `docs/cache-lifetimes.md` |
| 배포, 환경 변수, 운영 DB, 장애 대응 | `docs/runbook.md` |
| "왜 이렇게 했지" 싶은 설계 | `docs/decisions/` |
| UI, 색, 글자, 모션 | `frontend/DESIGN.md`. 값은 `frontend/src/index.css`, `frontend/tailwind.config.js` 에 있다 |
| Play Store, Android 위젯 | `docs/play-store.md`, `android/widget/README.md` |

문서 전체 목록은 `docs/README.md` 에 있다. 문서와 코드가 다르면 코드가 맞다. 그때는 문서를 고친다.

## 문서 최신화

코드를 바꾸면 관련 문서를 같은 커밋에서 고친다. 나중으로 미루지 않는다. 작업을 끝냈다고 말하기 전에 이 표를 변경분과 대조한다.

| 바꾼 것 | 함께 고칠 문서 |
|---|---|
| cron 간격, Redis TTL, Cache-Control | `docs/cache-lifetimes.md` |
| 라우터, 외부 API, 화면 경로, 계층 구조 | `docs/architecture.md` |
| 환경 변수, 배포 방식, 운영 절차, 장애 대응법 | `docs/runbook.md`, `.env.example` |
| 디자인 토큰, 공용 컴포넌트 규칙 | `frontend/DESIGN.md` |
| 되돌리기 어려운 선택, 기존 결정의 변경 | `docs/decisions/` 에 새 파일 |
| 재발할 수 있는 버그의 수정 | `docs/mistakes.md` |
| 문서 추가, 이동, 삭제 | `docs/README.md` |

- 개수나 버전처럼 자주 바뀌는 값은 문서에 옮겨 적지 않는다. 확인하는 명령이나 파일 위치를 적는다.
- 설계안, 작업 계획, 조사 자료는 `plans/` 에 쓴다. gitignore 대상이다. `docs/` 에 계획을 두지 않는다.
- 코드 주석은 `plans/` 를 인용하지 않는다. 남길 근거는 `docs/decisions/` 로 옮긴 뒤 인용한다.
- 문서를 고친 뒤 `python3 scripts/check_docs.py` 를 돌린다. 끊긴 경로, 목록에서 빠진 문서, 평문 접속 정보를 찾는다. CI 도 같은 검사를 한다.

## 명령

```bash
# 프론트 (frontend/)
npm run dev                         # :5173, /api 는 localhost:8000 으로 전달
npm test                            # 전체. 한 파일만: npx vitest run src/utils/eta.test.js
npm run lint && npm run build

# 백엔드 (backend/)
pytest -q                           # 전체. 한 파일만: pytest tests/test_school_api.py
uvicorn app.main:app --reload       # :8000

# 로컬 스택 (루트, backend/.env 필요)
docker compose up
```

CI(`.github/workflows/ci.yml`) 는 프론트 테스트, 빌드, 린트와 백엔드 pytest, 문서 검사를 돌린다.

## 꼭 지킬 규칙

근거와 사례는 `docs/mistakes.md` 에 있다.

1. 시각은 `ZoneInfo("Asia/Seoul")` 를 붙인 datetime 으로 비교한다. 문자열 비교를 쓰지 않고 자정을 넘는 경우를 고려한다.
2. 반올림, 포맷, day_type 매핑 같은 표시 로직은 헬퍼 한 곳에 둔다. 도착 시간 표시는 `frontend/src/utils/eta.js` 가 기준이다.
3. 공통 헬퍼로 합치기 전에 도메인별 시드 전제를 확인한다. 지하철은 `saturday` 시드가 없어 `sunday` 로 매핑한다.
4. 반응형은 CSS 로 숨기지 않고 JS breakpoint 로 조건부 마운트한다. 숨은 컴포넌트의 타이머가 계속 돈다.
5. 캐시 TTL 은 cron 간격 이하로 둔다. cron 만 캐시를 쓰는 키는 예외이며 `docs/cache-lifetimes.md` 의 기준을 따른다.
6. 외부 API 응답 배열은 요청한 키로 거른 뒤 비었는지 판정한다.
7. 접속 정보와 key 를 커밋하지 않는다. 이 저장소는 PUBLIC 이고 이 파일도 공개된다.
8. 운영 DB 에는 사용자 승인 없이 쓰지 않는다. `alembic revision --autogenerate` 를 실행하지 않는다.

## 커밋과 PR

- 기능 1개, 브랜치 1개, PR 1개로 한다. 머지한 브랜치는 지운다.
- 제목은 conventional commit 접두사로 시작하고 명사형으로 끝낸다.
- 본문은 문장 대신 리스트와 표로 쓴다. 무엇을 왜 바꿨는지 적는다.
- 가운뎃점, 줄표, 별표 강조, 이모지를 쓰지 않는다.

## 도메인 용어

- 정류소 번호: 정류장 표지판의 다섯 자리 번호. 화면과 주소(`/transit/stop/25701`)는 이 번호로 정류장을 가리킨다. GBIS station ID 와 다르다. 대응표는 `backend/app/data/bus_network.json` 에 있다.
- category: 버스 노선 방향. `등교` 는 서울에서 학교, `하교` 는 학교에서 서울이다. `(route_number, category)` 가 UNIQUE 다.
- day_type: `weekday`, `saturday`, `sunday`. 공휴일은 `sunday` 로 매핑한다.
- direction(셔틀): `0` 등교, `1` 하교, `2` 제2캠 등교, `3` 제2캠 하교.
- realtime target: 실시간을 보여줄 노선과 정류장의 조합. `bus_realtime_targets` 에 있어야 실시간 대상이다. 노선에 `gbis_route_id` 가 있다는 것만으로 판정하지 않는다.
- safety margin: 실시간 도착을 조금 일찍 보이게 하는 차감. `docs/decisions/0001-bus-safety-margin.md` 를 본다.
- stale: 최근 성공 응답으로 대신 보여주는 상태를 나타내는 플래그.
