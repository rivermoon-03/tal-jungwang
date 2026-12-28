import os

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address


def _client_ip(request: Request) -> str:
    # 프로덕션(nginx/Railway edge 뒤)에서만 프록시 헤더를 신뢰한다.
    # 개발 환경에서 신뢰하면 X-Forwarded-For 스푸핑으로 rate limit 우회 가능.
    if os.environ.get("ENVIRONMENT") == "production":
        xff = request.headers.get("x-forwarded-for")
        if xff:
            first = xff.split(",", 1)[0].strip()
            if first:
                return first
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
    return get_remote_address(request)


limiter = Limiter(key_func=_client_ip)

# 화면이 켜질 때마다 부르는 조회의 한도. 학교 와이파이는 여러 학생이 IP 하나를 함께 쓴다.
# 모두 Redis 캐시로 답하므로 요청이 늘어도 외부 API 호출은 늘지 않는다.
SCREEN_LIMIT = "300/minute"
