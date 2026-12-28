# 0002. 스키마 변경은 수동 SQL 로 한다

상태: 적용 중

## 배경

`backend/alembic/` 이 남아 있지만 revision 은 `destinations` 하나뿐이다. 나머지 테이블은 모두 `scripts/` 의 SQL 로 만들었다.

## 결정

- 운영 변경은 `scripts/prod_migration_YYYYMMDD_설명.sql` 로 쓰고 사람이 실행한다.
- 전체 스키마와 시드의 기준은 `scripts/schema.sql` 이다. 로컬 docker DB 는 이 파일로 초기화된다.
- alembic 은 쓰지 않는다.

## 버린 안

- `alembic revision --autogenerate`: alembic 이 모르는 테이블을 지우는 SQL 을 만들 수 있다.
- 배포할 때 자동 실행: 시간표 시드처럼 확인이 필요한 데이터 변경이 많다.

## 결과

운영 적용을 빠뜨릴 수 있다. backend 가 새 컬럼을 읽는다면 배포 전에 먼저 적용한다. 절차는 `docs/runbook.md` 에 있다.
