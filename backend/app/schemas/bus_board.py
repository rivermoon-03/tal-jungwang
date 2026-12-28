from pydantic import BaseModel


class BoardBus(BaseModel):
    seconds: int
    stops_away: int | None = None
    crowded: int | None = None
    crowded_estimated: bool = False
    seats: int = -1  # -1 정보 없음(좌석을 세지 않는 노선 포함), 0 만석
    plate: str | None = None


class BoardRoute(BaseModel):
    route_no: str
    destination: str | None = None
    stop_seq: int | None = None
    buses: list[BoardBus]


class BoardDeparture(BaseModel):
    route_no: str
    times: list[str]
    previous_day: bool = False  # 전날 운행의 심야편이 남아 있어 전날 표를 보낸 것


class BoardResponse(BaseModel):
    ars_id: str
    realtime_available: bool
    data_at: str | None = None
    routes: list[BoardRoute]
    departures: list[BoardDeparture]


class LiveBus(BaseModel):
    seq: int
    plate: str | None = None
    crowded: int | None = None


class LiveResponse(BaseModel):
    available: bool
    buses: list[LiveBus]


class LogDay(BaseModel):
    date: str
    arrivals: list[tuple[str, str, int | None]]


class LogInterval(BaseModel):
    p10_min: int | None = None
    p50_min: int | None = None
    p90_min: int | None = None
    sample_size: int | None = None
    is_low_sample: bool = False


class LogCrowdingPoint(BaseModel):
    hour: int
    minute: int
    ratio: float | None = None
    reliable: bool
    estimated: bool


class LogResponse(BaseModel):
    days: list[LogDay]
    interval: LogInterval | None = None
    crowding: dict[str, list[LogCrowdingPoint]]
