import logging

import asyncpg
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from strudel_hub.config import (
    DATABASE_URL,
    DB_HOST,
    DB_MAX_POOL_SIZE,
    DB_MIN_POOL_SIZE,
    DB_NAME,
    DB_PASSWORD,
    DB_PORT,
    DB_USER,
)

logger = logging.getLogger(__name__)

_service: "DatabaseService | None" = None


def _get_async_url() -> str:
    """SQLAlchemy async DSN (postgresql+asyncpg://)."""
    if DATABASE_URL:
        url = DATABASE_URL
        if url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return url
    return (
        f"postgresql+asyncpg://{DB_USER}:{DB_PASSWORD}"
        f"@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    )


def _get_raw_dsn() -> str:
    """Plain asyncpg DSN for the LISTEN connection (postgresql://)."""
    if DATABASE_URL:
        url = DATABASE_URL
        if url.startswith("postgresql+asyncpg://"):
            url = url.replace("postgresql+asyncpg://", "postgresql://", 1)
        return url
    return f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"


class DatabaseService:
    def __init__(self, engine: AsyncEngine):
        self.engine = engine
        self._listener_conn: asyncpg.Connection | None = None
        self._listener_callback = None

    @classmethod
    async def create(cls) -> "DatabaseService":
        engine = create_async_engine(
            _get_async_url(),
            pool_size=DB_MIN_POOL_SIZE,
            max_overflow=DB_MAX_POOL_SIZE - DB_MIN_POOL_SIZE,
        )
        return cls(engine)

    async def start_listener(self, callback):
        self._listener_conn = await asyncpg.connect(_get_raw_dsn())
        self._listener_callback = callback
        await self._listener_conn.add_listener("strudel_sessions", callback)
        logger.info("LISTEN on strudel_sessions channel")

    async def stop_listener(self):
        if self._listener_conn:
            if self._listener_callback:
                await self._listener_conn.remove_listener(
                    "strudel_sessions", self._listener_callback
                )
                self._listener_callback = None
            await self._listener_conn.close()
            self._listener_conn = None

    async def close(self):
        await self.stop_listener()
        await self.engine.dispose()


async def initialize_database() -> DatabaseService:
    global _service
    _service = await DatabaseService.create()
    return _service


async def shutdown_database():
    global _service
    if _service:
        await _service.close()
        _service = None


def get_database_service() -> DatabaseService | None:
    return _service
