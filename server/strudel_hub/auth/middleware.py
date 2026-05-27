import hashlib
import logging
import uuid
from contextvars import ContextVar

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from strudel_hub.auth.tokens import decode_access_token
from strudel_hub.config import COOKIE_NAME

logger = logging.getLogger(__name__)

_current_user_id: ContextVar[uuid.UUID | None] = ContextVar(
    "current_user_id", default=None
)
_auth_method: ContextVar[str | None] = ContextVar("auth_method", default=None)

# Module-level repository reference (set during app startup)
_repository = None

# Public paths that never require authentication
_PUBLIC_PREFIXES = (
    "/health",
    "/api/recorder",
    "/api/auth/login",
    "/api/auth/logout",
    "/api/auth/register",
    "/api/auth/confirm",
    "/api/auth/resend-confirmation",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/sessions",
    "/api/explore",
    "/api/pieces",
)


def set_auth_repository(repo) -> None:
    global _repository
    _repository = repo


def get_current_user_id() -> uuid.UUID | None:
    return _current_user_id.get()


def get_auth_method() -> str | None:
    return _auth_method.get()


def _is_public_path(path: str) -> bool:
    if any(path.startswith(p) for p in _PUBLIC_PREFIXES):
        return True
    # Static files (React SPA)
    if not path.startswith("/api"):
        return True
    # GET /api/auth/me is handled inside the route (returns 401 gracefully)
    if path.startswith("/api/auth/me"):
        return True
    return False


class AuthMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        _current_user_id.set(None)
        _auth_method.set(None)

        if _is_public_path(request.url.path):
            # Still attempt auth if credentials are present
            await self._try_authenticate(request)
            return await call_next(request)

        if not await self._try_authenticate(request):
            return JSONResponse(
                {"error": "Authentication required"},
                status_code=401,
            )

        return await call_next(request)

    async def _try_authenticate(self, request: Request) -> bool:
        # 1. Try cookie JWT (browser auth)
        token = request.cookies.get(COOKIE_NAME)
        if token:
            user_id = decode_access_token(token)
            if user_id:
                _current_user_id.set(user_id)
                _auth_method.set("cookie")
                return True

        # 2. Try API key (agent auth)
        raw_key = None
        auth_header = request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            raw_key = auth_header[7:]
        else:
            raw_key = request.query_params.get("api_key")

        if raw_key and _repository:
            key_hash = hashlib.sha256(raw_key.encode()).hexdigest()
            api_key = await _repository.get_api_key_by_hash(key_hash)
            if api_key:
                _current_user_id.set(api_key.user_id)
                _auth_method.set("api_key")
                return True

        return False
