import logging
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

import httpx
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cached_json, get_redis, set_cached_json
from app.core.calendar import get_day_type, get_holiday_name, is_holiday
from app.core.config import settings
from app.models.subway import SubwayCrowdingProfile, SubwayTimetableEntry

logger = logging.getLogger(__name__)

_TIMETABLE_TTL = 43200  # 12시간 — 시간표는 하루 단위로 갱신
# 혼잡 프로파일은 수동 적재(월 단위 통계) — cache-aside 라 6시간이면 충분히 신선하다.
_CROWDING_TTL = 21600
_KST = ZoneInfo("Asia/Seoul")


def _subway_day_type(d: date) -> str:
    """지하철 시간표용 day_type 매핑.

    subway_timetable_entries 시드는 weekday/sunday 만 존재하고 saturday 행이 0건이라,
    토요일도 sunday 시간표를 그대로 사용한다 (운영 합의된 quirk).
    공용 ``get_day_type`` 은 표준 매핑(saturday → "saturday") 을 유지하고,
    이 헬퍼에서만 saturday → sunday 로 다시 매핑한다.
    """
    day = get_day_type(d)
    return "sunday" if day == "saturday" else day


async def _load_entries(db: AsyncSession, day: str) -> list[dict]:
    """지하철 시간표 엔트리를 Redis 캐시에서 읽거나 DB에서 로드 후 캐시."""
    cache_key = f"subway:entries:{day}"
    cached = await get_cached_json(cache_key)
    if cached is not None:
        return cached

    stmt = (
        select(SubwayTimetableEntry)
        .where(SubwayTimetableEntry.day_type == day)
        .order_by(SubwayTimetableEntry.departure_time)
    )
    result = await db.execute(stmt)
    entries = result.scalars().all()

    data = [
        {
            "direction": e.direction,
            "departure_time": e.departure_time.strftime("%H:%M:%S"),
            "destination": e.destination or "",
            "updated_at": e.updated_at.isoformat() if e.updated_at else None,
        }
        for e in entries
    ]
    await set_cached_json(cache_key, data, ttl=_TIMETABLE_TTL)
    return data


async def get_timetable(
    db: AsyncSession, d: date, direction: str | None = None, day_type: str | None = None
) -> dict:
    day = day_type or _subway_day_type(d)
    entries = await _load_entries(db, day)

    groups: dict[str, list[dict]] = {
        "up": [], "down": [], "line4_up": [], "line4_down": [],
        "choji_up": [], "choji_dn": [], "siheung_up": [], "siheung_dn": [],
    }
    updated_at = None

    for e in entries:
        if direction and e["direction"] != direction:
            continue
        item = {"depart_at": e["departure_time"][:5], "destination": e["destination"]}
        if e["direction"] in groups:
            groups[e["direction"]].append(item)
        if e["updated_at"] and (updated_at is None or e["updated_at"] > updated_at):
            updated_at = e["updated_at"]

    return {
        "station": "정왕",
        "day_type": day,
        "updated_at": updated_at,
        "is_holiday": is_holiday(d),
        "holiday_name": get_holiday_name(d),
        "up": groups["up"],
        "down": groups["down"],
        "line4_up": groups["line4_up"],
        "line4_down": groups["line4_down"],
        "choji_up": groups["choji_up"],
        "choji_dn": groups["choji_dn"],
        "siheung_up": groups["siheung_up"],
        "siheung_dn": groups["siheung_dn"],
    }


async def get_next(db: AsyncSession, d: date, now_time: time) -> dict:
    """현재(KST) 시각 기준 각 방향의 다음 1·2번째 열차를 반환.

    자정 후 첫 운행 열차(예: 00:01) 가 23시대 사용자에게 보이지 않던 버그 수정:
      - 시간대를 KST 로 명시 (이전엔 UTC 부여, KST 입력 시각과 mismatch).
      - 문자열 사전순 비교 (`"23:55" <= "00:01"`) 제거 — 자정 wraparound 미고려.
      - 04시 이후에 조회한 새벽(4시 이전) 출발은 다음날로 보정.
      - 자정 보정 후 entries 순서가 깨질 수 있으므로 후보를 전부 모은 뒤
        diff 오름차순으로 정렬해 방향별 첫 2개 선택.
    """
    day = _subway_day_type(d)
    entries = await _load_entries(db, day)

    directions = (
        "up", "down", "line4_up", "line4_down",
        "choji_up", "choji_dn", "siheung_up", "siheung_dn",
    )
    now_dt = datetime.combine(d, now_time, tzinfo=_KST)

    # 방향별 후보 (diff_sec, depart_at, destination) 수집 후 정렬.
    candidates: dict[str, list[tuple[int, str, str]]] = {k: [] for k in directions}

    for e in entries:
        direction = e["direction"]
        if direction not in candidates:
            continue

        dep_time = time.fromisoformat(e["departure_time"])
        depart_dt = datetime.combine(d, dep_time, tzinfo=_KST)
        # 04시 이전 출발(예: 00:01)은 전날 운행의 끝이라 04시 이후에는 다음날로 본다.
        if dep_time.hour < 4 and now_time.hour >= 4:
            depart_dt += timedelta(days=1)

        diff_sec = int((depart_dt - now_dt).total_seconds())
        if diff_sec <= 0:
            continue

        candidates[direction].append(
            (diff_sec, e["departure_time"][:5], e["destination"])
        )

    nexts: dict[str, dict | None] = {}
    for direction in directions:
        remaining = sorted(candidates[direction], key=lambda x: x[0])
        if not remaining:
            nexts[direction] = None
            continue
        first = remaining[0]
        second = remaining[1] if len(remaining) >= 2 else None
        nexts[direction] = {
            "depart_at": first[1],
            "arrive_in_seconds": first[0],
            "destination": first[2],
            "next_depart_at": second[1] if second else None,
            "next_arrive_in_seconds": second[0] if second else None,
            # 막차 강조(야간 사용 시나리오) — 남은 열차 기준이라 정확히 "오늘의 막차"다.
            "is_last": len(remaining) == 1,
            "last_depart_at": remaining[-1][1],
        }

    return nexts


# ── 시간대 혼잡 프로파일 (B4) ──────────────────────────────────


async def get_crowding_profile(
    db: AsyncSession, station: str, line_id: str, direction: str, d: date
) -> list[dict]:
    """오늘 day_type 기준 시간대별 혼잡 레벨 배열을 반환한다.

    반환: ``[{"hour": 6, "level": 0.42}, ...]`` (hour 오름차순).
    테이블이 비어 있으면 빈 배열 — 프런트는 이때 섹션 자체를 그리지 않는다.

    day_type 은 공용 ``get_day_type`` (토요일 → "saturday", 공휴일 → "sunday") 을
    쓴다. ``_subway_day_type`` 의 saturday → sunday quirk 는 시간표 시드에
    saturday 행이 없어서 생긴 것이고, 교통카드 통계는 토요일 데이터가 실재하므로
    여기서는 표준 매핑을 유지한다.
    """
    day = get_day_type(d)
    cache_key = f"subway:crowding:{station}:{line_id}:{direction}:{day}"
    cached = await get_cached_json(cache_key)
    if cached is not None:
        return cached

    try:
        stmt = (
            select(SubwayCrowdingProfile)
            .where(
                SubwayCrowdingProfile.station_name == station,
                SubwayCrowdingProfile.line_id == line_id,
                SubwayCrowdingProfile.direction == direction,
                SubwayCrowdingProfile.day_type == day,
            )
            .order_by(SubwayCrowdingProfile.hour)
        )
        result = await db.execute(stmt)
        rows = result.scalars().all()
    except Exception as exc:
        # 테이블 미생성 환경(마이그레이션 미적용 로컬 등)에서 500 대신 빈 배열로
        # 저하한다. 실패 결과는 캐시하지 않아 다음 요청이 자가회복을 시도한다.
        logger.warning("혼잡 프로파일 조회 실패 [%s/%s/%s/%s]: %s",
                       station, line_id, direction, day, exc)
        return []

    # numeric(3,2) → float 캐스팅 (Decimal 은 JSON 직렬화 대상이 아님).
    data = [{"hour": r.hour, "level": float(r.level)} for r in rows]
    await set_cached_json(cache_key, data, ttl=_CROWDING_TTL)
    return data


# ── TAGO API 상수 ─────────────────────────────────────────────
_TAGO_BASE = "https://apis.data.go.kr/1613000/SubwayInfo/GetSubwaySttnAcctoSchdulList"
_SUINBUNDANG_ID = "MTRKRK1K257"
_LINE4_ID = "MTRKR4455"
# 서해선(시흥시청·초지)은 TAGO 데이터에 destination 필드가 없고 대곡-일산 연장구간 자체가 미등록 →
# tabriz.kr 기반 별도 시드(scripts/prod_migration_20260516_seohae_timetable.sql)를 사용한다.
# refresh_timetable이 실수로 서해선 행을 TAGO 데이터로 덮어쓰지 않도록 COMBO에서 제외.
_SERVED_DIRECTIONS = {"up", "down", "line4_up", "line4_down"}
_SUBWAY_COMBOS = [
    (_SUINBUNDANG_ID, "01", "U", "weekday", "up"),
    (_SUINBUNDANG_ID, "01", "D", "weekday", "down"),
    (_SUINBUNDANG_ID, "03", "U", "sunday",  "up"),
    (_SUINBUNDANG_ID, "03", "D", "sunday",  "down"),
    (_LINE4_ID,       "01", "U", "weekday", "line4_up"),
    (_LINE4_ID,       "01", "D", "weekday", "line4_down"),
    (_LINE4_ID,       "03", "U", "sunday",  "line4_up"),
    (_LINE4_ID,       "03", "D", "sunday",  "line4_down"),
]


async def refresh_timetable(db: AsyncSession) -> int:
    """TAGO API에서 정왕역 시간표를 새로 가져와 DB + Redis 캐시를 갱신한다.

    Returns:
        삽입된 행 수
    """
    now = datetime.now(timezone.utc)
    total = 0

    async with httpx.AsyncClient() as client:
        # 서해선(siheung_*, choji_*)은 별도 시드 사용 → DELETE 범위 제한.
        await db.execute(
            delete(SubwayTimetableEntry).where(
                SubwayTimetableEntry.direction.in_(_SERVED_DIRECTIONS)
            )
        )

        for station_id, daily_code, ud_code, day_type, direction in _SUBWAY_COMBOS:
            params = {
                "serviceKey": settings.DATA_GO_KR_SERVICE_KEY,
                "subwayStationId": station_id,
                "dailyTypeCode": daily_code,
                "upDownTypeCode": ud_code,
                "numOfRows": 500,
                "_type": "json",
            }
            resp = await client.get(_TAGO_BASE, params=params, timeout=30)
            resp.raise_for_status()
            data = resp.json()

            items = data.get("response", {}).get("body", {}).get("items", {}).get("item", [])
            if isinstance(items, dict):
                items = [items]

            for item in items:
                dep_str = item.get("depTime", "")
                if not dep_str or len(dep_str) < 6:
                    continue
                hh, mm, ss = int(dep_str[:2]), int(dep_str[2:4]), int(dep_str[4:6])
                dest = item.get("endSubwayStationNm", "") or ""
                if not dest and direction == "line4_up":
                    dest = "당고개"
                db.add(SubwayTimetableEntry(
                    direction=direction,
                    day_type=day_type,
                    departure_time=time(hh, mm, ss),
                    destination=dest,
                    updated_at=now,
                ))
                total += 1

        await db.commit()

    redis = await get_redis()
    for day in ("weekday", "saturday", "sunday"):
        await redis.delete(f"subway:entries:{day}")

    return total


async def needs_refresh(db: AsyncSession) -> bool:
    """DB에 지하철 시간표 데이터가 없으면 True."""
    result = await db.execute(select(func.count()).select_from(SubwayTimetableEntry))
    return (result.scalar() or 0) == 0
