"""정류소 번호 단위의 도착 전광판, 노선 위의 버스 위치, 지난 도착 기록.

수집기가 45초마다 부르는 정류장은 그 응답을 그대로 쓴다. 나머지 정류장은 누가 볼 때만
GBIS 를 부르고, 하루 호출 수를 settings.BUS_BOARD_DAILY_LIMIT 로 막는다.
근거는 docs/decisions/0006-stop-board-on-view.md 에 있다.
"""
import json
import logging
from datetime import date, datetime, time, timedelta
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import get_cached_json, get_or_fetch_with_lock, get_redis, set_cached_json
from app.core.calendar import get_day_type
from app.core.config import settings
from app.models.bus import BusRealtimeTarget, BusRoute, BusStop, BusTimetableEntry
from app.services.bus import apply_safety_margin
from app.services.bus_demand import mark_demand
from app.services.bus_stats import get_arrival_stats
from app.services.crowding_calibration import apply_calibration, load_calibrations
from app.services.crowding_flow import build_points
from app.services.external.gbis import fetch_arrivals, fetch_bus_locations

logger = logging.getLogger(__name__)
_KST = ZoneInfo("Asia/Seoul")
_NETWORK_PATH = Path(__file__).resolve().parent.parent / "data" / "bus_network.json"

BOARD_TTL = 40
_LOCATIONS_TTL = 30
_TIMETABLE_TTL = 3600
_LOG_TTL = 120
LOG_WEEKS = 4
# 04시 이전 운행은 전날 운행의 끝이다.
_SERVICE_DAY_START = timedelta(hours=4)
_DAY_START = time(4)
# 모든 노선이 멈춘 시간. 이때는 GBIS 를 부르지 않는다.
_QUIET_HOURS = range(2, 4)


class BoardUnavailable(Exception):
    """실시간을 받지 못했다. 화면은 시간표만 보여준다."""


@lru_cache(maxsize=1)
def network() -> dict:
    return json.loads(_NETWORK_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _route_names() -> dict[str, str]:
    return {gbis_id: name for name, gbis_id in network()["routes"].items()}


def board_key(gbis_station_id: str) -> str:
    return f"bus:board:{gbis_station_id}"


def service_day(now: datetime) -> date:
    return (now - _SERVICE_DAY_START).date()


async def _spend_call(now: datetime, api: str, limit: int) -> bool:
    """오늘 쓸 수 있는 조회가 남았으면 하나 쓰고 True. api 마다 GBIS 한도가 따로다."""
    try:
        redis = await get_redis()
        key = f"gbis:{api}_calls:{now:%Y%m%d}"
        used = await redis.incr(key)
        if used == 1:
            await redis.expire(key, 2 * 86400)
        return used <= limit
    except Exception:
        # 셀 수 없으면 부르지 않는다. 한도를 넘기면 다른 정류장 수집까지 멈춘다.
        logger.warning("GBIS %s 호출 수를 세지 못했다", api, exc_info=True)
        return False


async def _load_items(gbis_station_id: str, now: datetime) -> dict:
    if now.hour in _QUIET_HOURS:
        return {"cached_at": now.isoformat(), "items": []}

    async def fetch() -> dict:
        if not await _spend_call(now, "board", settings.BUS_BOARD_DAILY_LIMIT):
            raise BoardUnavailable("daily limit")
        items = await fetch_arrivals(gbis_station_id)
        return {"cached_at": now.isoformat(), "items": items}

    return await get_or_fetch_with_lock(board_key(gbis_station_id), BOARD_TTL, fetch)


def _seconds(item: dict, suffix: str) -> int:
    seconds = item.get(f"predict_time_sec{suffix}") or 0
    return seconds or max(0, (item.get(f"predict_time{suffix}") or 0) * 60 - 30)


def build_rows(payload: dict, now: datetime) -> list[dict]:
    """GBIS 항목을 노선별 행으로 바꾼다. 오는 차가 없는 노선도 빈 목록으로 남긴다."""
    elapsed = max(0, int((now - datetime.fromisoformat(payload["cached_at"])).total_seconds()))
    rows = []
    for item in payload["items"]:
        buses = []
        for suffix in ("1", "2"):
            raw = _seconds(item, suffix)
            if not raw:
                continue
            buses.append({
                "seconds": apply_safety_margin(max(0, raw - elapsed)),
                "stops_away": item.get(f"location_no{suffix}") or None,
                "crowded": item.get(f"crowded{suffix}") or None,
                "crowded_estimated": False,
                "seats": item.get(f"remain_seat{suffix}", -1),
                "plate": (item.get(f"plate_no{suffix}") or "")[-4:] or None,
            })
        rows.append({
            "route_no": _route_names().get(item["route_id"]) or str(item.get("route_name") or ""),
            "gbis_route_id": item["route_id"],
            "destination": item.get("dest_name") or None,
            "stop_seq": item.get("sta_order") or None,
            "buses": buses,
        })
    return [r for r in rows if r["route_no"]]


async def _apply_calibrations(db: AsyncSession, rows: list[dict], stop_id: int | None, now: datetime) -> None:
    rules = await load_calibrations(db) if stop_id else []
    if not rules:
        return
    ids = [r["gbis_route_id"] for r in rows]
    found = (await db.execute(select(BusRoute.id, BusRoute.gbis_route_id).where(BusRoute.gbis_route_id.in_(ids)))).all()
    day_type = "weekday" if now.weekday() <= 4 else "weekend"
    for row in rows:
        for route_id in (rid for rid, gbis_id in found if gbis_id == row["gbis_route_id"]):
            for bus in row["buses"]:
                level, estimated = apply_calibration(
                    bus["crowded"], rules, route_id=route_id, stop_id=stop_id, day_type=day_type, hour=now.hour
                )
                if estimated:
                    bus["crowded"], bus["crowded_estimated"] = level, True


async def _stop_timetable(db: AsyncSession, stop_id: int, day: date) -> dict[str, list[str]]:
    """노선별 하루 출발 시각. 00시대 편은 맨 뒤에 온다."""
    key = f"bus:board_timetable:v2:{stop_id}:{day}"
    cached = await get_cached_json(key)
    if cached is not None:
        return cached
    stmt = (
        select(BusRoute.route_number, BusTimetableEntry.departure_time)
        .join(BusRoute, BusRoute.id == BusTimetableEntry.route_id)
        .where(BusTimetableEntry.stop_id == stop_id, BusTimetableEntry.day_type == get_day_type(day))
    )
    by_route: dict[str, list[time]] = {}
    for route_no, at in (await db.execute(stmt)).all():
        by_route.setdefault(route_no, []).append(at)
    data = {no: [f"{t:%H:%M}" for t in sorted(ts, key=lambda t: (t < _DAY_START, t))] for no, ts in by_route.items()}
    await set_cached_json(key, data, ttl=_TIMETABLE_TTL)
    return data


def merge_departures(today: dict, previous: dict, clock: time) -> list[dict]:
    """04시 전에는 전날 운행의 심야편이 남은 노선만 전날 표를 쓴다. 나머지는 오늘 첫차를 보여줘야 한다."""
    late = {
        no: times
        for no, times in previous.items()
        if clock < _DAY_START and any(clock <= time.fromisoformat(t) < _DAY_START for t in times)
    }
    rows = [{"route_no": no, "times": ts, "previous_day": True} for no, ts in late.items()]
    return rows + [{"route_no": no, "times": ts, "previous_day": False} for no, ts in today.items() if no not in late]


async def _stop_departures(db: AsyncSession, stop_id: int, now: datetime) -> list[dict]:
    day, clock = now.date(), now.time().replace(second=0, microsecond=0, tzinfo=None)
    previous = await _stop_timetable(db, stop_id, day - timedelta(days=1)) if clock < _DAY_START else {}
    return merge_departures(await _stop_timetable(db, stop_id, day), previous, clock)


async def get_board(db: AsyncSession, ars_id: str, now: datetime | None = None) -> dict | None:
    gbis_station_id = network()["stops"].get(ars_id)
    if gbis_station_id is None:
        return None
    now = now or datetime.now(_KST)
    await mark_demand(gbis_station_id)

    available, payload = True, {"cached_at": now.isoformat(), "items": []}
    try:
        payload = await _load_items(gbis_station_id, now)
    except BoardUnavailable:
        available = False
    except Exception as exc:
        # httpx 예외 문자열에는 인증키가 든 URL 이 들어갈 수 있어 종류만 남긴다.
        logger.warning("정류장 %s 도착 조회 실패: %s", ars_id, type(exc).__name__)
        available = False

    stop_id = (
        await db.execute(select(BusStop.id).where(BusStop.gbis_station_id == gbis_station_id))
    ).scalar_one_or_none()
    rows = build_rows(payload, now)
    await _apply_calibrations(db, rows, stop_id, now)
    return {
        "ars_id": ars_id,
        "realtime_available": available,
        "data_at": payload["cached_at"] if available else None,
        "routes": rows,
        "departures": await _stop_departures(db, stop_id, now) if stop_id else [],
    }


async def load_locations(gbis_route_id: str, now: datetime | None = None) -> list[dict] | None:
    """노선의 버스 위치. 상한을 다 썼거나 GBIS 가 실패하면 None 이다."""
    now = now or datetime.now(_KST)
    if now.hour in _QUIET_HOURS:
        return []

    async def fetch() -> dict:
        # 실패도 잠깐 저장해 장애 중에 요청마다 다시 부르지 않는다.
        if not await _spend_call(now, "location", settings.BUS_LOCATION_DAILY_LIMIT):
            return {"buses": None}
        try:
            return {"buses": await fetch_bus_locations(gbis_route_id)}
        except Exception as exc:
            logger.warning("노선 %s 위치 조회 실패: %s", gbis_route_id, type(exc).__name__)
            return {"buses": None}

    return (await get_or_fetch_with_lock(f"bus:locations:v2:{gbis_route_id}", _LOCATIONS_TTL, fetch))["buses"]


async def get_live(route_no: str, now: datetime | None = None) -> dict | None:
    """노선 위의 버스. seq 는 노선 정류장 순번이다."""
    gbis_route_id = network()["routes"].get(route_no)
    if gbis_route_id is None:
        return None
    buses = await load_locations(gbis_route_id, now)
    return {
        "available": buses is not None,
        "buses": [
            {"seq": b["station_seq"], "plate": b["plate_no"][-4:] or None, "crowded": b["crowded"] or None}
            for b in buses or []
        ],
    }


# 혼잡도는 그 차가 이 정류장에 다가오던 마지막 관측값이다.
_LOG_SQL = text("""
SELECT h.arrived_at AT TIME ZONE 'Asia/Seoul' AS at, h.plate_no,
       (SELECT l.crowded FROM bus_crowding_logs l
         WHERE l.route_id = h.route_id AND l.stop_id = h.stop_id AND l.plate_no = h.plate_no
           AND l.recorded_at BETWEEN h.arrived_at - interval '25 minutes' AND h.arrived_at + interval '3 minutes'
         ORDER BY l.recorded_at DESC LIMIT 1) AS crowded
FROM bus_arrival_history h
WHERE h.route_id = :route_id AND h.stop_id = :stop_id
  AND h.arrived_at >= :since
  AND ((h.arrived_at AT TIME ZONE 'Asia/Seoul') - interval '4 hours')::date = ANY(:days)
ORDER BY h.arrived_at
""")

_CROWDING_SQL = text("""
SELECT bucket, day_type, avg_crowded, sample_size, sample_days, c1, c2, c3, c4
FROM bus_crowding_stats
WHERE route_id = :route_id AND stop_id = :stop_id
ORDER BY bucket
""")


def group_log(rows, days: list[date]) -> list[dict]:
    out: dict[date, list] = {d: [] for d in days}
    for at, plate, crowded in rows:
        out[service_day(at)].append([f"{at:%H:%M}", plate[-4:], crowded])
    return [{"date": d.isoformat(), "arrivals": out[d]} for d in days]


async def get_log(db: AsyncSession, route_no: str, ars_id: str, now: datetime | None = None) -> dict | None:
    """오늘과 같은 요일 4주의 도착 기록과 이 정류장의 통계. 관측하지 않는 조합이면 None."""
    gbis_station_id = network()["stops"].get(ars_id)
    if gbis_station_id is None or route_no not in network()["routes"]:
        return None
    now = now or datetime.now(_KST)
    today = service_day(now)
    key = f"bus:log:{route_no}:{ars_id}:{today}:{now.hour}"
    cached = await get_cached_json(key)
    if cached is not None:
        return cached or None

    target = (
        await db.execute(
            select(BusRealtimeTarget.bus_route_id, BusRealtimeTarget.bus_stop_id)
            .join(BusRoute, BusRoute.id == BusRealtimeTarget.bus_route_id)
            .join(BusStop, BusStop.id == BusRealtimeTarget.bus_stop_id)
            .where(
                BusRealtimeTarget.enabled.is_(True),
                BusRoute.route_number == route_no,
                BusStop.gbis_station_id == gbis_station_id,
            )
            .limit(1)
        )
    ).first()
    if target is None:
        await set_cached_json(key, {}, ttl=_LOG_TTL)
        return None

    params = {"route_id": target.bus_route_id, "stop_id": target.bus_stop_id}
    days = [today - timedelta(weeks=n) for n in range(LOG_WEEKS)]
    since = datetime.combine(days[-1], datetime.min.time(), tzinfo=_KST)
    log_rows = (await db.execute(_LOG_SQL, {**params, "days": days, "since": since})).all()
    crowding = (await db.execute(_CROWDING_SQL, params)).mappings().all()
    rules = await load_calibrations(db)
    data = {
        "days": group_log(log_rows, days),
        "interval": await get_arrival_stats(db, *params.values(), get_day_type(today), now.hour),
        "crowding": {
            kind: build_points([r for r in crowding if r["day_type"] == kind], rules=rules, day_type=kind, **params)
            for kind in ("weekday", "weekend")
        },
    }
    await set_cached_json(key, data, ttl=_LOG_TTL)
    return data
