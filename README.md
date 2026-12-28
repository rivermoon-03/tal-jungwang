# 탈:정왕

한국공학대학교와 경기과기대 학생을 위한 교통 정보 PWA다. 버스 실시간 도착, 지하철과 셔틀 시간표, 학교 공지, 학식, 날씨를 한곳에서 보여준다.

| 영역 | 기술 | 배포 |
|---|---|---|
| `frontend/` | React, Vite, Tailwind, Zustand | Vercel |
| `backend/` | FastAPI, SQLAlchemy, Redis, APScheduler | Railway |
| 데이터 | PostgreSQL, Redis | Railway |

## 로컬 실행

Docker 와 Node 22 가 필요하다.

```bash
cp backend/.env.example backend/.env     # [필수] 표시 항목을 채운다
cp frontend/.env.example frontend/.env
docker compose up                        # DB, Redis, 백엔드 :8000

cd frontend
npm ci
npm run dev                              # http://localhost:5173
```

외부 API key 가 비어 있으면 해당 기능의 데이터가 나오지 않는다. 발급처는 `backend/.env.example` 에 있다.

## 문서

- 구조: [docs/architecture.md](docs/architecture.md)
- 전체 목록: [docs/README.md](docs/README.md)
- 작업 규칙: [CLAUDE.md](CLAUDE.md)
