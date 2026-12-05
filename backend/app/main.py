import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.auth import router as auth_router
from app.api.files import router as files_router
from app.api.rooms import router as rooms_router
from app.websocket.room_ws import router as ws_router
from app.core.config import get_settings
from app.core.database import Base, engine
from app.core.rate_limit import limiter
from app.workers.cleanup import run_cleanup_loop
import app.models  # noqa: F401 — ensure all models are registered

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    stop_event = asyncio.Event()
    cleanup_task = asyncio.create_task(run_cleanup_loop(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        await cleanup_task


app = FastAPI(
    title="GHOSTLAB API",
    description="Your Digital Workspace — Secure Temporary Hybrid File Sharing & Developer Companion",
    version="3.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth_router)
app.include_router(rooms_router)
app.include_router(files_router)
app.include_router(ws_router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": "3.0.0",
        "storage_backend": settings.STORAGE_BACKEND,
    }
