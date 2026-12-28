import json
from datetime import date, datetime, time
from unittest.mock import AsyncMock, patch
from zoneinfo import ZoneInfo

import fakeredis
import pytest

from app.core.config import settings
from app.services import bus_board
from app.services.external.gbis import parse_arrivals

KST = ZoneInfo("Asia/Seoul")
NOON = datetime(2026, 12, 28, 12, 0, 40, tzinfo=KST)


def item(route_id="224000062", sec1=300, sec2=0, **extra):
    return {
        "route_id": route_id, "route_name": "33", "dest_name": "시흥시청역", "sta_order": 26,
        "predict_time_sec1": sec1, "predict_time_sec2": sec2, "predict_time1": 0, "predict_time2": 0,
        "location_no1": 3, "location_no2": 0, "crowded1": 1, "crowded2": 0,
        "remain_seat1": -1, "remain_seat2": -1, "plate_no1": "경기77바3289", "plate_no2": "", **extra,
    }


@pytest.fixture
def redis():
    fake = fakeredis.aioredis.FakeRedis(decode_responses=True)
    with (
        patch("app.services.bus_board.get_redis", AsyncMock(return_value=fake)),
        patch("app.core.cache.get_redis", AsyncMock(return_value=fake)),
    ):
        yield fake


def test_network_covers_every_stop_and_route_once():
    data = bus_board.network()
    assert data["stops"]["25174"] == "224000567"
    assert len(set(data["routes"].values())) == len(data["routes"])


def test_rows_subtract_cache_age_then_safety_margin():
    """300초에서 캐시 나이 40초를 뺀 260초에 마진 52초를 적용한다."""
    payload = {"cached_at": "2026-12-28T12:00:00+09:00", "items": [item()]}
    [row] = bus_board.build_rows(payload, NOON)
    assert row["route_no"] == "시흥33"
    assert row["buses"] == [{
        "seconds": 208, "stops_away": 3, "crowded": 1, "crowded_estimated": False, "seats": -1, "plate": "3289",
    }]


def test_rows_keep_routes_without_a_bus():
    payload = {"cached_at": NOON.isoformat(), "items": [item(route_id="999", sec1=0, route_name="25")]}
    [row] = bus_board.build_rows(payload, NOON)
    assert (row["route_no"], row["buses"]) == ("25", [])


def test_parsed_gbis_item_has_what_a_row_needs():
    body = {"busArrivalList": {
        "routeId": 224000027, "routeName": "26-1", "routeDestName": " 능곡공영차고지 ", "routeDestId": 1,
        "staOrder": 38, "predictTimeSec1": 600, "locationNo1": 5, "plateNo1": "경기77바0001",
    }}
    payload = {"cached_at": NOON.isoformat(), "items": parse_arrivals(body, "224000861")}
    [row] = bus_board.build_rows(payload, NOON)
    assert (row["route_no"], row["destination"], row["stop_seq"]) == ("26-1", "능곡공영차고지", 38)


@pytest.mark.anyio
async def test_collector_payload_is_reused_without_a_call(redis):
    payload = {"cached_at": NOON.isoformat(), "items": [item()]}
    await redis.set(bus_board.board_key("224000639"), json.dumps(payload))
    with patch.object(bus_board, "fetch_arrivals", AsyncMock()) as fetch:
        assert await bus_board._load_items("224000639", NOON) == payload
    fetch.assert_not_called()


@pytest.mark.anyio
async def test_viewed_stop_is_fetched_once_per_ttl(redis):
    with patch.object(bus_board, "fetch_arrivals", AsyncMock(return_value=[item()])) as fetch:
        await bus_board._load_items("224000601", NOON)
        await bus_board._load_items("224000601", NOON)
    assert fetch.await_count == 1


@pytest.mark.anyio
async def test_daily_limit_stops_calls(redis, monkeypatch):
    monkeypatch.setattr(settings, "BUS_BOARD_DAILY_LIMIT", 1)
    with patch.object(bus_board, "fetch_arrivals", AsyncMock(return_value=[])) as fetch:
        await bus_board._load_items("224000601", NOON)
        with pytest.raises(bus_board.BoardUnavailable):
            await bus_board._load_items("224000628", NOON)
    assert fetch.await_count == 1


@pytest.mark.anyio
async def test_no_calls_while_every_route_sleeps(redis):
    with patch.object(bus_board, "fetch_arrivals", AsyncMock()) as fetch:
        payload = await bus_board._load_items("224000601", NOON.replace(hour=3))
    assert payload["items"] == []
    fetch.assert_not_called()


@pytest.mark.anyio
async def test_unknown_stop_and_route_are_none():
    assert await bus_board.get_board(AsyncMock(), "00000") is None
    assert await bus_board.get_live("없는노선") is None
    assert await bus_board.get_log(AsyncMock(), "시흥33", "00000") is None


@pytest.mark.anyio
async def test_live_hides_the_full_plate(redis):
    buses = [{"plate_no": "경기77바3289", "station_id": "1", "station_seq": 26, "low_plate": False, "crowded": 0}]
    with patch.object(bus_board, "fetch_bus_locations", AsyncMock(return_value=buses)):
        live = await bus_board.get_live("시흥33", NOON)
    assert live == {"available": True, "buses": [{"seq": 26, "plate": "3289", "crowded": None}]}


@pytest.mark.anyio
async def test_live_failure_is_cached_and_never_logs_the_key(redis, caplog):
    boom = AsyncMock(side_effect=RuntimeError("https://apis.data.go.kr/?serviceKey=SECRET"))
    with patch.object(bus_board, "fetch_bus_locations", boom):
        for _ in range(2):
            assert await bus_board.get_live("시흥33", NOON) == {"available": False, "buses": []}
    assert boom.await_count == 1
    assert "SECRET" not in caplog.text


@pytest.mark.anyio
async def test_live_stops_at_its_own_daily_limit(redis, monkeypatch):
    monkeypatch.setattr(settings, "BUS_LOCATION_DAILY_LIMIT", 0)
    with patch.object(bus_board, "fetch_bus_locations", AsyncMock()) as fetch:
        assert (await bus_board.get_live("시흥33", NOON))["available"] is False
    fetch.assert_not_called()


def test_log_puts_after_midnight_arrival_on_the_previous_service_day():
    days = [date(2026, 12, 28), date(2026, 12, 21)]
    rows = [
        (datetime(2026, 12, 21, 17, 9), "경기77바3286", 1),
        (datetime(2026, 12, 29, 0, 12), "경기77바3289", None),
    ]
    assert bus_board.group_log(rows, days) == [
        {"date": "2026-12-28", "arrivals": [["00:12", "3289", None]]},
        {"date": "2026-12-21", "arrivals": [["17:09", "3286", 1]]},
    ]


def test_departures_use_the_previous_day_only_while_a_late_bus_remains():
    """토요일 00:10. 금요일 3400 은 00:30 이 남았고 5602 는 끝났다."""
    saturday = {"3400": ["05:40", "23:50"], "5602": ["06:00"]}
    friday = {"3400": ["05:40", "00:30"], "5602": ["05:30", "00:00"]}
    rows = {r["route_no"]: r for r in bus_board.merge_departures(saturday, friday, time(0, 10))}
    assert (rows["3400"]["previous_day"], rows["3400"]["times"][-1]) == (True, "00:30")
    assert (rows["5602"]["previous_day"], rows["5602"]["times"]) == (False, ["06:00"])
    after = {r["route_no"]: r["previous_day"] for r in bus_board.merge_departures(saturday, friday, time(0, 40))}
    assert after == {"3400": False, "5602": False}


def test_departures_ignore_the_previous_day_after_four():
    [row] = bus_board.merge_departures({"3400": ["05:40"]}, {"3400": ["00:30"]}, time(4, 0))
    assert row["previous_day"] is False
