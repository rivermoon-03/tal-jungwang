from datetime import datetime

import pytest

from app.services.venues import open_venues_now, season_of


@pytest.mark.parametrize(
    ("month", "day", "season"),
    [(12, 21, "semester"), (12, 22, "vacation"), (2, 28, "vacation"), (3, 1, "semester"),
     (6, 21, "semester"), (6, 22, "vacation"), (8, 31, "vacation"), (9, 1, "semester")],
)
def test_season_follows_the_screen_rule(month, day, season):
    assert season_of(datetime(2027, month, day)) == season


def names(now):
    return {v["name"] for v in open_venues_now(now, season=season_of(now), limit=99)}


def test_shops_closed_on_holidays_are_hidden_on_new_year():
    """2027-01-01 은 금요일이지만 공휴일이다."""
    assert "커피베이" in names(datetime(2026, 12, 29, 12))
    assert "커피베이" not in names(datetime(2027, 1, 1, 12))


def test_sanhak_shops_are_listed():
    assert {"토마토도시락", "나드리김밥"} <= names(datetime(2026, 12, 29, 12))
    assert "토마토도시락" not in names(datetime(2027, 1, 3, 12))
