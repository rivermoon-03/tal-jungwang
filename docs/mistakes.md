# mistakes.md — 과거 실수 도감

> git 히스토리 270 커밋(2026-04-13 ~ 05-31)을 분석해 **실제로 발생한** 버그·회귀·운영 사고를 카테고리로 정리했다.
> 새 작업 전 관련 카테고리를 확인하고, 같은 실수를 반복하지 않는다. 각 항목은 `해시 — 증상 — 원인 — 방지책` 순.

커밋 해시는 2026-07-19 이력 정리 이전 것이라 main 에서 찾을 수 없다. 언급된 화면 컴포넌트에는 이후 리디자인으로 없어진 것도 있다. 사례보다 방지책을 기준으로 읽는다.

---

## 1. 시간 / 타임존 / 달력 (가장 비싸고 반복됨)

> 2026-05-16 하루에만 타임존·달력 버그 4건이 연쇄로 터졌다.

- **`780cbf2`** — 자정 후 첫 열차가 23시대 사용자에게 안 보임.
  원인: KST 값에 UTC tzinfo를 잘못 부여 + 시각을 **문자열 사전순(`"00:01" <= "23:30"`)으로 비교** → 자정 wraparound 미고려.
- **`784040c` → `d4ec6b3`** — 공휴일을 `sunday` 시간표로 매핑하는 리팩터가 곧바로 **토요일 빈 시간표 회귀**를 유발.
  원인: 공용 `get_day_type`로 일원화했으나 `subway_timetable_entries`는 `saturday` 시드 0건 / `sunday` 476건. 도메인 시드 전제를 안 봄.
- **`500f895`** — 공휴일 명칭이 영어로 표시. 원인: `country_holidays("KR")` 기본 언어가 영어 → `language='ko'` 강제.

- **2026-12** — 버스만 공휴일에 평일 시간표를 보여줌(2027-01-01 신정에 3400 하교 43편, 휴일 시간표는 37편).
  원인: `bus.py`, `bus_collector.py`, 화면 두 곳이 요일만 보는 판정을 따로 들고 있었음. 서버는 `get_day_type`, 화면은 `date` 로 물어 서버가 준 `schedule_type` 을 쓴다.

- **2026-12** — 강남역 3400 의 막차가 00:30 인데 23:50 으로, 4호선은 00:05 인데 23:32 로 시간표에 표시됨.
  원인: 시각 순 목록의 마지막 값을 막차로 썼는데 00시대 편은 맨 앞에 정렬됨. 04시 이전 출발은 전날 운행의 끝으로 본다. 화면은 `departures`, 서버는 `_service_clock` 을 쓴다.

- **2026-12** — 재설계 화면이 토요일 00:10 에 금요일 막차 대신 토요일 첫차를 안내함(배포 전 리뷰에서 발견).
  원인: 04시 이전을 전날 운행으로 계산하면서 시간표는 달력 날짜로 받음. 화면은 `pickTable`, 서버는 `merge_departures` 로 전날 표에 남은 심야편이 있을 때만 전날 표를 쓴다.

**방지책**
- 시각 비교/diff는 **무조건 tz-aware `datetime`**. 문자열 비교 금지.
- 모든 시각 I/O에 `ZoneInfo("Asia/Seoul")` 명시. KST 값에 UTC tzinfo 부여 패턴 금지.
- 자정 넘김 회귀 테스트(막차/낮/자정직후/방향혼합)를 도메인별로 고정.
- 공통 헬퍼 일원화 시 각 도메인의 시드 전제(`saturday` 0건 등)를 먼저 검증. 도메인 특수 규칙은 어댑터 헬퍼로 분리.

---

## 2. 버스 도착 예측 (반올림 정책 churn)

> 반올림 정책이 `round` → `ceil` → `floor`로 **두 번 뒤집힘**.

- **`4ec4b20`** — 마커와 패널의 도착 분이 불일치. 원인: 두 곳이 다른 반올림(`round` vs `ceil`) 사용.
- **`ccf731b`** — 239초가 "4분"으로 과대표시. `ceil` → `floor` 정정 + `busArrivalDisplay.js` 헬퍼 분리 + 단위 테스트.
- **`776de83`** — minute-only GBIS 폴백의 +30s bias 제거(`minutes*60 - 30` 중간값 보정).
- **`5895cca`** — `apply_safety_margin`이 float 반환 → `int | None` 계약 위반. raw=1 경계도 커버.
- **`1063281` / `132b47b`** — conservative safety margin 도입: `clamp(raw*0.20, 30, 150)`초 차감.

**방지책**
- 반올림/포맷 정책은 **한 헬퍼에 정의하고 import**. 마커·패널·카드가 각자 인라인 `Math.*`를 쓰면 반드시 어긋난다.
- 외부 API 단위(초 vs 분) 폴백 시 균등분포 중간값 보정을 공통 헬퍼로.
- 표시 정책은 spec 문서로 근거를 남기고 상수화(`SAFETY_RATIO` 등)해 운영 후 튜닝 가능하게.

---

## 3. UI / 반응형

- **`eecc5cc`** — 태블릿에서 지도 드래그 안 됨. 원인: 컨테이너 `touch-action: none` 누락 → 브라우저가 드래그를 네이티브 스크롤로 가로챔.
- **`9921365`** — 모바일 모달이 좌→우로 슬라이드. 원인: `index.css`에 `.md\:animate-slide-in-left` **글로벌 규칙**을 둬서 Tailwind `md:` 미디어쿼리를 우회(중복 정의).
- **`a2d6781` / `d8ddc32`** — 탭 전환 시 active 하이라이트 stale (모바일·PC 같은 날 재발).
  원인: (1) `pathname`을 마운트 시 1회만 읽고 `popstate` 미구독 → `usePathname` 신설. (2) PC 컴포넌트가 `hidden md:block`으로 **CSS만 숨겨져 React 트리엔 마운트** → GPS auto-sync `useEffect`가 백그라운드로 작동 → `useIsDesktop`로 한쪽만 마운트.
- **`f3a2a79`** — 다크모드 본문 흰색 + dock 토글 무반응. 원인: (1) `ink-dark` 토큰이 안 먹어 `dark:text-white` 회피. (2) `toggleDarkMode`가 `themeMode='system'` 원시값 기준이라 system-dark에서 첫 클릭 무반응.

**방지책**
- **CSS로 숨기지 말고 JS 브레이크포인트로 조건부 마운트.** 숨겨진 컴포넌트의 `useEffect`/타이머/GPS를 항상 의심.
- 반응형 애니메이션은 **tailwind.config에만** 정의. `index.css` 글로벌 클래스로 `md:` 변형 재정의 금지.
- 네비 active는 `popstate` 구독 훅(`usePathname`)으로 단일화.
- 터치 지도/캔버스는 `touch-action: none` 기본 적용.
- 다크모드는 "보이는 상태(`darkMode`)" 기준으로 토글. `themeMode` 원시값 기준 금지.

---

## 4. 캐싱 / 데이터 신선도 (TTL ping-pong)

- **`c79afc8`** — 학식 메뉴 갱신 지연. 원인: 하루 2회 cron이라 stale이 길고 1회 누락 시 다음날까지 자가회복 없음 → 07~14시 매시 cron + Redis TTL 6h→1h + Cache-Control 1800→300.
- **`4ece80e` / `a19ef6f`** — 메트릭 표시 안 됨(같은 날 재수정). 원인: Grafana datasource `uid` 누락(`-- Mixed --`) + Railway IPv6 ULA(`fc00::/7`) 사설망 화이트리스트 누락.
- **`1e79327`** — 구버전 SW 캐시 고착 → v6 + activate 시 `SW_UPDATED` postMessage로 강제 reload.
- **`81a0326`** — subway 캐시 TTL 90→150s(외부 API 예산 초과 방지).

- **2026-12** — 갱신이 끊기면 남은 초가 0 에서 멈춰 모든 버스가 "곧 도착" 으로 굳음(배포 전 리뷰에서 발견).
  원인: `max(0, 남은 초 - 흐른 초)`. 지나간 버스는 빼고, 150초 넘게 새 응답이 없으면 시간표와 안내로 바꾼다.

**방지책**
- **TTL ≤ cron 간격**으로 설계해 cron 누락도 cache-aside 자가회복. `misfire_grace_time` 설정.
- 다층 캐시(Redis / HTTP / CDN / SW) 수명을 **한 표로 문서화**해 어느 레이어가 stale인지 추적.
- 외부 API budget을 폴링 설계 상수로 명시. TTL/간격 변경 시 budget 재계산.
- Grafana datasource는 `uid` 고정. 배포 환경 사설망(IPv4 RFC6598 + IPv6 ULA) 모두 화이트리스트.

---

## 5. 마이그레이션 / DB 회귀

- **`d4ec6b3`** — saturday 시드 0건 회귀(§1 중복). 공통 추상화가 시드 전제를 깸.
- **`88565c7`** — startup 자동 마이그레이션 도입 전까지 수동 누락 위험 존재.
- **이중 마이그레이션 위험(상시)** — `backend/alembic/`은 `destinations` 1개만 알고 나머지 17테이블은 `prod_migration_*.sql`로만 관리. `alembic revision --autogenerate` 돌리면 **나머지 테이블을 DROP하려 시도**한다. 절대 무심코 autogenerate 하지 말 것.
- **`prod_migration_*.sql` 자동 실행 없음** — `docker-compose`는 `schema.sql`만 init으로 마운트. prod 적용은 수동. 롤백 SQL도 없음.

**방지책**
- 시드 존재를 마이그레이션 후 assertion/스모크 테스트로 검증(특정 day_type 행 수 > 0).
- 공통 추상화 PR엔 영향받는 모든 도메인 회귀 테스트 동반.
- 마이그레이션 전략을 한쪽으로 정리(§ database-engineer 참조). autogenerate 금지 주석 유지.

---

## 6. 보안 / 시크릿

- **`36044df`** — `.gitignore` 강화로 `.env.*` 변형 차단. 기존엔 `.env`/`*.env`만 막아 `.env.from.railway`가 빠져나갈 수 있었음. 추가: `.env.*`, `**/.env.*`, `!.env.example`.
  - 히스토리에 실제 커밋된 흔적은 없으나(예방적 hardening), 로컬/공유 채널 노출 가능성은 별도 확인 + 노출 시 키 로테이션.

**방지책**
- `.env.*` 와일드카드 + `!.env.example` allow-list를 초기부터 적용.
- pre-commit secret 스캔(gitleaks/trufflehog). `.env.from.*` 류 파일명 명시 차단.
- 클라이언트에 노출되는 키를 쓰게 되면 발급처에서 도메인을 제한한다. 지금 지도는 키가 없다(0007).

---

## 7. 커밋 위생

- **빈/무의미 메시지 62개** (`.` 51개 + `,` `r` `--` `/` `..`). 2026-04-20엔 `.` 13연속.
- fix 커밋 본문이 종종 `.` 한 글자.
- **머지 패턴 이상**: PR #3~#8이 **모두 같은 브랜치 `feat/cafeteria-tab`** 재사용 → "같은 커밋 두 번 보임" 혼란.

**방지책**
- commitlint로 빈 본문/`.` 제목 거부.
- 기능 1개 = 브랜치 1개 = PR 1개, 머지 후 브랜치 삭제.
- WIP는 squash/`--fixup`으로 정리 후 머지.

---

## 8. 외부 API 폴백

- **`c8ce32d`** — 토요일 본캠 셔틀 폴백 미발동. 원인: 응답 `directions` 배열에 요청 외 방향(2캠)이 섞여 `directions.length===0`이 false. → "요청한 direction의 `times[]`가 비었는지"로 판정 변경.
- **`99ae3a3`** — 근처에 실시간 버스 없으면 노선 행 자체가 사라짐 → null placeholder로 행 보장.
- **`b255f60`** — 마커 패널 arrivals 항상 null. 원인: `apiFetch`가 data를 직접 반환하는데 `.data`를 한 번 더 벗긴 shape 불일치.

- **2026-12** — 구로행 5602 를 반대편 정류장으로 안내함. 도착 기록 3,670건도 반대 방향 차였다.
  원인: 이마트라는 이름만 보고 25173 에 등록함. GBIS 노선 순서에서 구로행 기점은 25174 이고 25173 은 시흥터미널로 들어오는 길이다.

- **2026-12**: 시내버스가 모두 만석으로 표시됨. 원인: GBIS 는 좌석을 세지 않는 노선에도 `remainSeatCnt` 0 을 보내는데 이를 만차로 읽음. `routeTypeCd` 가 좌석형인 노선의 값만 쓰도록 변경.

**방지책**
- 외부 응답 배열은 **요청한 키로 필터링 후 빈 여부 판정**(`length===0` 직접 사용 금지).
- "데이터 없음(empty)"과 "항목 자체 없음(missing row)" 구분. 항상 보일 행은 null placeholder로 보장.
- API response shape(`{data}` 한 겹 vs 직접 반환)을 fetch 래퍼에서 단일화 + 테스트로 고정.
- 폴백 경로 loading을 메인 로딩에 합산(깜빡임 방지).
- 외부 API 의 0 이 실제 값인지 미집계인지 종류가 다른 항목끼리 비교해 확인한다.
- 정류장을 등록할 때 이름이 아니라 GBIS `getBusRouteStationListv2` 의 순서와 회차 지점으로 방향을 확인한다.

---

## 상위 교차 원칙 (외워둘 것)

1. **인라인 중복 로직이 회귀의 근원** → 헬퍼 모듈 + 단위 테스트 강제.
2. **시각은 항상 tz-aware datetime**, 문자열 비교 금지.
3. **CSS로 숨긴 컴포넌트의 부작용(useEffect/타이머/GPS)을 의심** → JS 조건부 마운트.
4. **공통 추상화 도입 = 전 도메인 회귀 테스트 동반.**
5. **다층 캐시 수명 문서화 + TTL ≤ cron 간격.**
6. **커밋 위생 / 브랜치 1:1 PR.**
