"""GBIS 노선 정보로 정류장, 노선 정적 데이터를 만든다.

  backend/app/data/bus_network.json         서버가 조회를 허용하는 정류장과 노선
  frontend/src/data/routes/<노선>.json      지도에 그릴 길과 정류장 순서

노선이 개편되면 다시 실행하고 두 결과를 함께 커밋한다. GBIS 를 노선마다 두 번 부른다.
실행: backend/.env 가 있는 상태에서 python3 scripts/export_bus_network.py
"""
import json
import math
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://apis.data.go.kr/6410000/busrouteservice/v2/"

# 화면의 노선 번호와 GBIS routeId
ROUTES = {
    "시흥33": "224000062", "20-1": "224000011", "시흥1": "213000006", "99-2": "224000034",
    "5200": "224000052", "3400": "224000050", "5602": "216000047", "3401": "224000071",
    "6502": "224000061", "11-A": "224000036", "26-1": "224000027",
}
# 화면에 나오는 정류소 번호
STOPS = ["25701", "25681", "25173", "25174", "25779", "25680", "25198", "25835", "25854", "25484"]
# 번호가 노선 정보에 없는 서울 정류장은 이름으로 찾는다.
NAMED_STOPS = {"22851": "사당역14번출구"}
SIMPLIFY_DEG = 0.00005


def service_key() -> str:
    text = (ROOT / "backend/.env").read_text(encoding="utf-8")
    match = re.search(r'^DATA_GO_KR_SERVICE_KEY="?([^"\n]+)', text, re.M)
    if not match:
        sys.exit("backend/.env 에 DATA_GO_KR_SERVICE_KEY 가 없다")
    return match[1]


def call(operation: str, key: str, route_id: str, field: str) -> list[dict]:
    query = urllib.parse.urlencode({"serviceKey": key, "format": "json", "routeId": route_id})
    try:
        with urllib.request.urlopen(f"{BASE}{operation}?{query}", timeout=20) as resp:
            body = json.load(resp)["response"].get("msgBody", {})
    except Exception as exc:
        # URL 에 인증키가 있어 예외 내용을 그대로 찍지 않는다.
        sys.exit(f"{operation} {route_id} 실패: {type(exc).__name__}")
    items = body.get(field, [])
    return items if isinstance(items, list) else [items]


def simplify(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Douglas-Peucker. 지도에서 구분되지 않는 점을 뺀다."""
    if len(points) < 3:
        return points
    keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = points[a], points[b]
        length = math.hypot(x2 - x1, y2 - y1)
        far, at = 0.0, None
        for i in range(a + 1, b):
            x, y = points[i]
            d = abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / length if length else math.hypot(x - x1, y - y1)
            if d > far:
                far, at = d, i
        if at is not None and far > SIMPLIFY_DEG:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [points[i] for i in sorted(keep)]


def build_route(stations: list[dict], line: list[dict]) -> dict:
    turn = next((s["stationSeq"] for s in stations if s.get("turnYn") == "Y"), stations[0]["turnSeq"])
    path = [(p["y"], p["x"]) for p in line]
    target = (stations[turn - 1]["y"], stations[turn - 1]["x"])
    # 순환 경로라 처음과 끝 근처가 회차 지점과 겹칠 수 있어 가운데에서만 찾는다.
    middle = range(len(path) // 5, len(path) * 4 // 5)
    cut = min(middle, key=lambda i: math.dist(path[i], target))
    rounded = lambda pts: [[round(a, 5), round(b, 5)] for a, b in simplify(pts)]  # noqa: E731
    return {
        "turn": turn,
        "stops": [
            [s["stationName"].strip(), str(s.get("mobileNo") or "").strip(), round(s["y"], 5), round(s["x"], 5)]
            for s in stations
        ],
        "path": [rounded(path[: cut + 1]), rounded(path[cut:])],
    }


def main() -> None:
    key = service_key()
    out = ROOT / "frontend/src/data/routes"
    out.mkdir(parents=True, exist_ok=True)
    stops: dict[str, str] = {}
    for name, route_id in ROUTES.items():
        stations = call("getBusRouteStationListv2", key, route_id, "busRouteStationList")
        line = call("getBusRouteLineListv2", key, route_id, "busRouteLineList")
        for s in stations:
            ars = str(s.get("mobileNo") or "").strip()
            if ars in STOPS:
                stops[ars] = str(s["stationId"])
            for known, label in NAMED_STOPS.items():
                if s["stationName"].strip() == label:
                    stops[known] = str(s["stationId"])
        text = json.dumps(build_route(stations, line), ensure_ascii=False, separators=(",", ":"))
        (out / f"{name}.json").write_text(text + "\n", encoding="utf-8")
        print(name, len(stations), len(text))
    missing = set(STOPS) | set(NAMED_STOPS)
    missing -= stops.keys()
    if missing:
        sys.exit(f"노선 정보에서 찾지 못한 정류장: {sorted(missing)}")
    network = {"stops": dict(sorted(stops.items())), "routes": ROUTES}
    (ROOT / "backend/app/data/bus_network.json").write_text(
        json.dumps(network, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
