"""막차가 자정을 넘기는 노선의 운행 종료 판정.

구로디지털단지역 5602 는 07:05 에 시작해 00:00 에 끝난다. 시각만 비교하면 00:00 이
첫차가 되어 밤에는 "첫차 00:00", 새벽에는 운행 중으로 나온다.
"""
from datetime import date, time
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.services.bus import _routes_off_service, _service_clock

WINDOW = [(12, time(7, 5), time(0, 0))]
FIRST = [(12, time(7, 5))]


def _db(*results):
    return MagicMock(execute=AsyncMock(side_effect=[MagicMock(all=MagicMock(return_value=r)) for r in results]))


def test_service_clock_은_자정_뒤를_하루의_끝에_둔다():
    assert _service_clock(time(4, 0)) < _service_clock(time(23, 50)) < _service_clock(time(0, 30))


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("d", "now", "expected"),
    [
        (date(2026, 12, 28), time(23, 55), {}),
        (date(2026, 12, 29), time(0, 15), {12: ("07:05", "today")}),
        (date(2026, 12, 29), time(5, 0), {12: ("07:05", "today")}),
    ],
)
async def test_자정_넘긴_노선의_운행_종료_판정(d, now, expected):
    assert await _routes_off_service(_db(WINDOW, FIRST), [12], d, now) == expected
