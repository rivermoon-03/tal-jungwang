"""경기도 버스도착정보 / 버스위치정보 v2 API 클라이언트."""

from app.core.config import settings
from app.core.http_client import get_http_client
from app.services.gbis_quota import check_quota

ARRIVAL_URL = "https://apis.data.go.kr/6410000/busarrivalservice/v2/getBusArrivalListv2"
LOCATION_URL = "https://apis.data.go.kr/6410000/buslocationservice/v2/getBusLocationListv2"

# 좌석 수를 세는 노선 유형: 직행좌석, 좌석, 광역급행, 경기순환, 농어촌 직행좌석, 농어촌 좌석
_SEAT_ROUTE_TYPES = {"11", "12", "14", "16", "21", "22"}


def _common_params(**extra) -> dict:
    return {"serviceKey": settings.DATA_GO_KR_SERVICE_KEY, "format": "json", **extra}


def _parse_body(data: dict) -> dict:
    return data.get("response", {}).get("msgBody", {})


def _as_list(body: dict, key: str) -> list[dict]:
    items = body.get(key, [])
    if isinstance(items, dict):
        items = [items]
    return items


def _seat_count(value, route_type) -> int:
    """remainSeatCnt 파싱. 누락/비정상은 -1(정보 없음).

    일반 시내버스는 좌석을 세지 않는데도 GBIS 가 늘 0 을 보내므로 좌석형 노선의 값만 쓴다.

    `int(x or -1)` 방식은 0석(만차)을 falsy 로 취급해 -1 로 뭉갠다 — 광역버스
    잔여좌석 표시에서 "만차"와 "정보 없음"은 정반대의 말이므로 0을 보존한다.
    """
    if str(route_type) not in _SEAT_ROUTE_TYPES:
        return -1
    try:
        return int(value)
    except (TypeError, ValueError):
        return -1


async def fetch_arrivals(station_id: str) -> list[dict]:
    """정류소의 실시간 버스 도착 정보 조회."""
    params = _common_params(stationId=station_id)
    client = await get_http_client()
    resp = await client.get(ARRIVAL_URL, params=params)
    resp.raise_for_status()
    await check_quota(resp.headers, "arrival")

    return parse_arrivals(_parse_body(resp.json()), station_id)


def parse_arrivals(body: dict, station_id: str) -> list[dict]:
    """도착정보 본문 → 노선별 항목.

    기점이자 종점인 정류장(예: 시화터미널의 3400)에서는 같은 노선이 두 번 온다. 여기서 출발하는 편과,
    한 바퀴 돌고 와서 여기서 운행을 마치는 편이다. 후자는 행선지(routeDestId)가 이 정류장이라 승객이 탈 수 없으니 뺀다.
    """
    if not body:
        return []

    results = []
    for item in _as_list(body, "busArrivalList"):
        if str(item.get("routeDestId", "")) == str(station_id):
            continue
        results.append({
            "route_id": str(item.get("routeId", "")),
            "route_name": str(item.get("routeName", "") or ""),
            "dest_name": str(item.get("routeDestName", "") or "").strip(),
            "sta_order": int(item.get("staOrder", 0) or 0),
            "predict_time1": int(item.get("predictTime1", 0) or 0),
            "predict_time2": int(item.get("predictTime2", 0) or 0),
            "predict_time_sec1": int(item.get("predictTimeSec1", 0) or 0),
            "predict_time_sec2": int(item.get("predictTimeSec2", 0) or 0),
            "location_no1": int(item.get("locationNo1", 0) or 0),
            "location_no2": int(item.get("locationNo2", 0) or 0),
            "remain_seat1": _seat_count(item.get("remainSeatCnt1"), item.get("routeTypeCd")),
            "remain_seat2": _seat_count(item.get("remainSeatCnt2"), item.get("routeTypeCd")),
            "low_plate1": item.get("lowPlate1", 0) == 1 or item.get("lowPlate1", "0") == "1",
            "plate_no1": item.get("plateNo1", ""),
            "plate_no2": item.get("plateNo2", ""),
            "crowded1": int(item.get("crowded1") or 0),
            "crowded2": int(item.get("crowded2") or 0),
        })
    return results


async def fetch_bus_locations(route_id: str) -> list[dict]:
    """노선의 실시간 버스 위치 목록 조회.

    v2 API는 좌표를 제공하지 않고 stationId/stationSeq만 반환한다.
    """
    params = _common_params(routeId=route_id)
    client = await get_http_client()
    resp = await client.get(LOCATION_URL, params=params)
    resp.raise_for_status()
    await check_quota(resp.headers, "location")

    body = _parse_body(resp.json())
    if not body:
        return []

    results = []
    for item in _as_list(body, "busLocationList"):
        results.append({
            "plate_no": item.get("plateNo", ""),
            "station_id": str(item.get("stationId", "")),
            "station_seq": int(item.get("stationSeq", 0) or 0),
            "low_plate": item.get("lowPlate", 0) == 1 or item.get("lowPlate", "0") == "1",
            "crowded": int(item.get("crowded", 0) or 0),
        })
    return results
