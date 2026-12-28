from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.limiter import SCREEN_LIMIT, limiter
from app.schemas.bus_board import BoardResponse, LiveResponse, LogResponse
from app.schemas.common import ApiResponse
from app.services.bus_board import get_board, get_live, get_log

router = APIRouter(prefix="/api/v1/bus", tags=["bus"])

ArsId = Path(pattern=r"^\d{5}$")


@router.get("/board/{ars_id}")
@limiter.limit(SCREEN_LIMIT)
async def bus_board(request: Request, response: Response, ars_id: str = ArsId, db: AsyncSession = Depends(get_db)):
    """정류소 번호 하나의 노선별 도착과 이 정류장에서 출발하는 노선의 시간표."""
    data = await get_board(db, ars_id)
    if data is None:
        raise HTTPException(status_code=404, detail="등록되지 않은 정류소 번호입니다.")
    response.headers["Cache-Control"] = "public, max-age=10, stale-while-revalidate=20"
    return ApiResponse[BoardResponse].ok(data)


@router.get("/live/{route_no}")
@limiter.limit(SCREEN_LIMIT)
async def bus_live(request: Request, response: Response, route_no: str):
    """노선 위에서 운행 중인 버스의 정류장 순번."""
    data = await get_live(route_no)
    if data is None:
        raise HTTPException(status_code=404, detail="등록되지 않은 노선입니다.")
    response.headers["Cache-Control"] = "public, max-age=10, stale-while-revalidate=20"
    return ApiResponse[LiveResponse].ok(data)


@router.get("/log/{route_no}/{ars_id}")
@limiter.limit(SCREEN_LIMIT)
async def bus_log(
    request: Request, response: Response, route_no: str, ars_id: str = ArsId, db: AsyncSession = Depends(get_db)
):
    """오늘과 같은 요일 4주의 도착 기록. 관측하지 않는 조합은 data 가 null 이다."""
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return ApiResponse[LogResponse | None].ok(await get_log(db, route_no, ars_id))
