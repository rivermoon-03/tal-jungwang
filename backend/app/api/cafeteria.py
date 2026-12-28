from fastapi import APIRouter, Request, Response

from app.core.limiter import SCREEN_LIMIT, limiter
from app.schemas.cafeteria import CafeteriaMenuResponse
from app.schemas.common import ApiResponse
from app.services.cafeteria import get_menu

router = APIRouter(prefix="/api/v1/cafeteria", tags=["cafeteria"])


@router.get("/menu")
@limiter.limit(SCREEN_LIMIT)
async def cafeteria_menu(request: Request, response: Response):
    data = await get_menu()
    if not data:
        return ApiResponse.fail("NO_MENU", "현재 식단표를 가져올 수 없습니다.")
    # 학교가 월요일 오전 늦게 새 식단을 올리는 경우가 있어
    # CDN/브라우저가 stale을 오래 들고 있으면 사용자가 지난주 메뉴를 보게 됨.
    response.headers["Cache-Control"] = "public, max-age=300, stale-while-revalidate=900"
    return ApiResponse[CafeteriaMenuResponse].ok(data)
