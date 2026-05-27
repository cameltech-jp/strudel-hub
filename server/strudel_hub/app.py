import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.types import ASGIApp, Receive, Scope, Send

from strudel_hub.auth.middleware import AuthMiddleware, set_auth_repository
from strudel_hub.config import CORS_ORIGINS, JWT_SECRET, STATIC_DIR
from strudel_hub.models.session import session_store
from strudel_hub.routes.api_keys import router as api_keys_router
from strudel_hub.routes.auth import router as auth_router
from strudel_hub.routes.explore import router as explore_router
from strudel_hub.routes.sessions import router as sessions_router
from strudel_hub.services.database import initialize_database, shutdown_database
from strudel_hub.services.repository import StrudelRepository

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if not JWT_SECRET:
        raise RuntimeError(
            "JWT_SECRET must be set. Generate one with: python -c "
            "\"import secrets; print(secrets.token_hex(32))\""
        )

    db_service = await initialize_database()
    repo = StrudelRepository(db_service.engine)
    session_store.set_repository(repo)
    set_auth_repository(repo)
    await db_service.start_listener(
        session_store.handle_notification_callback
    )
    logger.info("PostgreSQL persistence enabled")

    yield

    await shutdown_database()


app = FastAPI(title="StrudelHub", lifespan=lifespan)

origins = [o.strip() for o in CORS_ORIGINS.split(",") if o.strip()]
if "*" in origins:
    raise RuntimeError(
        "CORS_ORIGINS must not contain '*' when allow_credentials=True"
    )
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)
app.add_middleware(AuthMiddleware)

app.include_router(auth_router, prefix="/api")
app.include_router(api_keys_router, prefix="/api")
app.include_router(sessions_router, prefix="/api")
app.include_router(explore_router, prefix="/api")


@app.get("/health")
async def health():
    return JSONResponse({"status": "ok"})


# Serve React SPA static files (production)
if STATIC_DIR.exists():

    class CacheHeadersMiddleware:
        """Wrap an ASGI app and add Cache-Control headers for hashed assets."""
        def __init__(self, app: ASGIApp) -> None:
            self.app = app

        async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
            async def send_with_cache(message: dict) -> None:
                if message["type"] == "http.response.start":
                    headers = list(message.get("headers", []))
                    headers.append((b"cache-control", b"public, max-age=31536000, immutable"))
                    message["headers"] = headers
                await send(message)
            await self.app(scope, receive, send_with_cache)

    assets_app = StaticFiles(directory=str(STATIC_DIR / "assets"))
    app.mount("/assets", CacheHeadersMiddleware(assets_app), name="static-assets")

    @app.api_route("/{full_path:path}", methods=["GET", "HEAD"])
    async def serve_spa(full_path: str):
        # Root path → serve pre-rendered index.html
        if not full_path:
            return FileResponse(STATIC_DIR / "index.html")
        file_path = STATIC_DIR / full_path
        if file_path.is_file():
            return FileResponse(file_path)
        # Serve pre-rendered SSG page (e.g. /about -> about/index.html)
        index_path = file_path / "index.html"
        if index_path.is_file():
            return FileResponse(index_path)
        return FileResponse(STATIC_DIR / "200.html")
