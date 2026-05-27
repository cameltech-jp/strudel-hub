import hashlib
import logging
import secrets
import uuid

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from strudel_hub.auth.middleware import get_auth_method, get_current_user_id
from strudel_hub.models.session import session_store

logger = logging.getLogger(__name__)
router = APIRouter()

MAX_KEYS_PER_USER = 20


def _require_cookie_user() -> tuple[uuid.UUID, JSONResponse | None]:
    """Require cookie-authenticated user. Returns (user_id, error_response)."""
    if get_auth_method() != "cookie":
        return None, JSONResponse(  # type: ignore[return-value]
            {"error": "Authentication required"}, status_code=401
        )
    user_id = get_current_user_id()
    if not user_id:
        return None, JSONResponse(  # type: ignore[return-value]
            {"error": "Authentication required"}, status_code=401
        )
    return user_id, None


@router.get("/keys")
async def list_keys():
    user_id, err = _require_cookie_user()
    if err:
        return err

    repo = session_store._repository
    keys = await repo.list_api_keys(user_id)

    return JSONResponse({
        "keys": [
            {
                "id": str(k.id),
                "name": k.name,
                "created_at": k.created_at.isoformat(),
                "last_used_at": k.last_used_at.isoformat() if k.last_used_at else None,
            }
            for k in keys
        ]
    })


@router.post("/keys")
async def create_key(request: Request):
    user_id, err = _require_cookie_user()
    if err:
        return err

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    name = (body.get("name") or "").strip()
    if not name:
        return JSONResponse({"error": "Name is required"}, status_code=400)
    if len(name) > 100:
        return JSONResponse(
            {"error": "Name must be 100 characters or less"}, status_code=400
        )

    repo = session_store._repository
    count = await repo.count_api_keys(user_id)
    if count >= MAX_KEYS_PER_USER:
        return JSONResponse(
            {"error": f"Maximum {MAX_KEYS_PER_USER} API keys allowed"},
            status_code=422,
        )

    raw_key = secrets.token_hex(32)
    key_hash = hashlib.sha256(raw_key.encode()).hexdigest()
    key_id = uuid.uuid4()

    api_key = await repo.create_api_key(key_id, user_id, key_hash, name)

    return JSONResponse(
        {
            "id": str(api_key.id),
            "name": api_key.name,
            "created_at": api_key.created_at.isoformat(),
            "key": raw_key,
        },
        status_code=201,
    )


@router.delete("/keys/{key_id}")
async def delete_key(key_id: str):
    user_id, err = _require_cookie_user()
    if err:
        return err

    try:
        kid = uuid.UUID(key_id)
    except ValueError:
        return JSONResponse({"error": "Invalid key ID"}, status_code=400)

    repo = session_store._repository
    deleted = await repo.delete_api_key(user_id, kid)
    if not deleted:
        return JSONResponse({"error": "Key not found"}, status_code=404)

    return JSONResponse(None, status_code=204)
