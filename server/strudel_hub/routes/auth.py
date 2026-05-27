import logging
import re
import uuid

from fastapi import APIRouter, Request, UploadFile, File
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from strudel_hub.auth.middleware import get_auth_method, get_current_user_id
from strudel_hub.auth.passwords import hash_password, verify_password
from strudel_hub.auth.tokens import (
    password_fingerprint,
    create_access_token,
    create_confirmation_token,
    create_reset_token,
    decode_confirmation_token,
    decode_reset_token,
)
from strudel_hub.config import COOKIE_NAME, COOKIE_SECURE, JWT_EXPIRE_HOURS, avatar_url
from strudel_hub.models.session import session_store
from strudel_hub.services.email import (
    send_confirmation_email,
    send_password_reset_email,
)
from strudel_hub.services.image import (
    ACCEPTED_CONTENT_TYPES,
    MAX_UPLOAD_BYTES,
    validate_and_process,
)
from strudel_hub.services import storage

logger = logging.getLogger(__name__)
router = APIRouter()

# Dummy hash for constant-time rejection when email not found
_DUMMY_HASH = hash_password("__dummy__")
_MIN_PASSWORD_LENGTH = 8
_USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{1,30}$")


def _sanitize_email_prefix(email: str) -> str:
    local = email.split("@")[0]
    cleaned = re.sub(r"[^a-zA-Z0-9_]", "", local)
    return cleaned[:26] or "user"


def _pick_unique_username(base: str, taken: set[str]) -> str:
    taken_lower = {u.lower() for u in taken}
    if base.lower() not in taken_lower:
        return base
    i = 2
    while f"{base}{i}".lower() in taken_lower:
        i += 1
    return f"{base}{i}"


def _user_response(user) -> dict:
    return {
        "id": str(user.id),
        "email": user.email,
        "username": user.username,
        "avatar": avatar_url(user.avatar),
    }


@router.post("/auth/login")
async def login(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    if not email or not password:
        return JSONResponse(
            {"error": "Email and password are required"}, status_code=400
        )

    repo = session_store._repository
    user = await repo.get_user_by_email(email)

    # Constant-time: always run verify even if user not found
    stored_hash = user.password_hash if user else _DUMMY_HASH
    valid = verify_password(password, stored_hash)

    if not user or not valid:
        return JSONResponse({"error": "Invalid credentials"}, status_code=401)

    if not user.email_confirmed:
        return JSONResponse(
            {"error": "unconfirmed", "email": user.email},
            status_code=403,
        )

    token = create_access_token(user.id)
    response = JSONResponse(_user_response(user))
    response.set_cookie(
        COOKIE_NAME,
        token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=JWT_EXPIRE_HOURS * 3600,
        path="/",
    )
    return response


@router.post("/auth/logout")
async def logout():
    response = JSONResponse({"ok": True})
    response.delete_cookie(COOKIE_NAME, path="/")
    return response


@router.get("/auth/me")
async def me():
    user_id = get_current_user_id()
    if not user_id:
        return JSONResponse({"error": "Not authenticated"}, status_code=401)

    repo = session_store._repository
    user = await repo.get_user_by_id(user_id)
    if not user:
        return JSONResponse({"error": "User not found"}, status_code=404)

    return JSONResponse(_user_response(user))


@router.post("/auth/register")
async def register(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    if not email or "@" not in email:
        return JSONResponse({"error": "Valid email is required"}, status_code=400)

    if len(password) < _MIN_PASSWORD_LENGTH:
        return JSONResponse(
            {"error": f"Password must be at least {_MIN_PASSWORD_LENGTH} characters"},
            status_code=400,
        )

    repo = session_store._repository
    existing = await repo.get_user_by_email(email)
    if existing:
        # Resend confirmation if unconfirmed; always return same response
        if not existing.email_confirmed:
            token = create_confirmation_token(existing.id)
            await send_confirmation_email(email, token)
        return JSONResponse(
            {"message": "Check your email to confirm your account"},
            status_code=201,
        )

    password_hash_value = hash_password(password)
    base = _sanitize_email_prefix(email)

    # Retry username generation on collision (concurrent registrations)
    user = None
    for attempt in range(3):
        taken = await repo.get_usernames_by_prefix(base)
        username = _pick_unique_username(base, taken)
        try:
            user = await repo.create_user(
                user_id=uuid.uuid4(),
                email=email,
                password_hash=password_hash_value,
                username=username,
                email_confirmed=False,
            )
            break
        except IntegrityError as exc:
            # Duplicate email → give up (handled above for known users)
            if "email" in str(exc).lower():
                return JSONResponse(
                    {"message": "Check your email to confirm your account"},
                    status_code=201,
                )
            # Duplicate username → retry with refreshed taken set
            continue

    if user is None:
        return JSONResponse(
            {"message": "Check your email to confirm your account"},
            status_code=201,
        )

    token = create_confirmation_token(user.id)
    await send_confirmation_email(email, token)

    return JSONResponse(
        {"message": "Check your email to confirm your account"},
        status_code=201,
    )


@router.post("/auth/confirm")
async def confirm_email(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    token = (body.get("token") or "").strip()
    if not token:
        return JSONResponse({"error": "Token is required"}, status_code=400)

    user_id = decode_confirmation_token(token)
    if not user_id:
        return JSONResponse(
            {"error": "Invalid or expired confirmation link"},
            status_code=400,
        )

    repo = session_store._repository
    confirmed = await repo.confirm_user(user_id)

    # Even if already confirmed, still auto-login
    user = await repo.get_user_by_id(user_id)
    if not user:
        return JSONResponse({"error": "User not found"}, status_code=404)

    access_token = create_access_token(user.id)
    response = JSONResponse(_user_response(user))
    response.set_cookie(
        COOKIE_NAME,
        access_token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=JWT_EXPIRE_HOURS * 3600,
        path="/",
    )
    return response


@router.post("/auth/resend-confirmation")
async def resend_confirmation(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    email = (body.get("email") or "").strip().lower()
    if not email:
        return JSONResponse({"error": "Email is required"}, status_code=400)

    repo = session_store._repository
    user = await repo.get_user_by_email(email)

    # Always return success to prevent email enumeration
    if user and not user.email_confirmed:
        token = create_confirmation_token(user.id)
        await send_confirmation_email(email, token)

    return JSONResponse(
        {"message": "If that email is registered and unconfirmed, a confirmation email has been sent"}
    )


@router.post("/auth/forgot-password")
async def forgot_password(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    email = (body.get("email") or "").strip().lower()
    if not email:
        return JSONResponse({"error": "Email is required"}, status_code=400)

    repo = session_store._repository
    user = await repo.get_user_by_email(email)

    # Only send if user exists and is confirmed
    if user and user.email_confirmed:
        token = create_reset_token(user.id, user.password_hash)
        await send_password_reset_email(email, token)

    # Always return success to prevent email enumeration
    return JSONResponse(
        {"message": "If that email is registered, a password reset link has been sent"}
    )


@router.post("/auth/reset-password")
async def reset_password(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    token = (body.get("token") or "").strip()
    new_password = body.get("new_password") or ""

    if not token:
        return JSONResponse({"error": "Token is required"}, status_code=400)

    if len(new_password) < _MIN_PASSWORD_LENGTH:
        return JSONResponse(
            {"error": f"Password must be at least {_MIN_PASSWORD_LENGTH} characters"},
            status_code=400,
        )

    result = decode_reset_token(token)
    if not result:
        return JSONResponse(
            {"error": "Invalid or expired password reset link"},
            status_code=400,
        )

    user_id, pfp = result
    repo = session_store._repository
    user = await repo.get_user_by_id(user_id)

    # Verify user exists, is confirmed, and token hasn't been used
    if not user or not user.email_confirmed or password_fingerprint(user.password_hash) != pfp:
        return JSONResponse(
            {"error": "Invalid or expired password reset link"},
            status_code=400,
        )

    await repo.update_password(user_id, hash_password(new_password))

    return JSONResponse(
        {"message": "Password updated. Please sign in with your new password."}
    )


@router.post("/auth/change-password")
async def change_password(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    user_id = get_current_user_id()
    if not user_id or get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    current_password = body.get("current_password") or ""
    new_password = body.get("new_password") or ""

    if not current_password:
        return JSONResponse(
            {"error": "Current password is required"}, status_code=400
        )

    if len(new_password) < _MIN_PASSWORD_LENGTH:
        return JSONResponse(
            {"error": f"Password must be at least {_MIN_PASSWORD_LENGTH} characters"},
            status_code=400,
        )

    repo = session_store._repository
    user = await repo.get_user_by_id(user_id)

    # Constant-time: always run verify even if user not found
    stored_hash = user.password_hash if user else _DUMMY_HASH
    valid = verify_password(current_password, stored_hash)

    if not user or not valid:
        return JSONResponse(
            {"error": "Current password is incorrect"}, status_code=400
        )

    await repo.update_password(user_id, hash_password(new_password))

    return JSONResponse({"message": "Password updated"})


@router.patch("/auth/profile")
async def update_profile(request: Request):
    user_id = get_current_user_id()
    if not user_id or get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    repo = session_store._repository
    user = await repo.get_user_by_id(user_id)
    if not user:
        return JSONResponse({"error": "User not found"}, status_code=404)

    # Handle username update
    if "username" in body:
        username = (body.get("username") or "").strip()
        if not _USERNAME_RE.match(username):
            return JSONResponse(
                {"error": "Username must be 1-30 characters, alphanumeric and underscores only"},
                status_code=400,
            )

        try:
            await repo.update_username(user_id, username)
        except IntegrityError:
            return JSONResponse(
                {"error": "Username already taken"}, status_code=409
            )

    user = await repo.get_user_by_id(user_id)
    return JSONResponse(_user_response(user))


@router.post("/auth/avatar")
async def upload_avatar(file: UploadFile = File(...)):
    user_id = get_current_user_id()
    if not user_id or get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    if file.content_type not in ACCEPTED_CONTENT_TYPES:
        return JSONResponse(
            {"error": "Only JPEG, PNG, WebP, and GIF images are supported"},
            status_code=400,
        )

    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        return JSONResponse(
            {"error": f"Image must be smaller than {MAX_UPLOAD_BYTES // (1024 * 1024)} MB"},
            status_code=413,
        )

    try:
        processed = validate_and_process(data)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)

    repo = session_store._repository
    user = await repo.get_user_by_id(user_id)
    if not user:
        return JSONResponse({"error": "User not found"}, status_code=404)

    old_key = user.avatar

    try:
        key = await storage.upload_avatar(user_id, processed)
    except RuntimeError as exc:
        return JSONResponse({"error": str(exc)}, status_code=503)

    await repo.update_avatar(user_id, key)

    if old_key:
        await storage.delete_avatar(old_key)

    user = await repo.get_user_by_id(user_id)
    return JSONResponse(_user_response(user))


@router.delete("/auth/avatar")
async def delete_avatar():
    user_id = get_current_user_id()
    if not user_id or get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    repo = session_store._repository
    user = await repo.get_user_by_id(user_id)
    if not user:
        return JSONResponse({"error": "User not found"}, status_code=404)

    old_key = user.avatar
    await repo.update_avatar(user_id, None)

    if old_key:
        await storage.delete_avatar(old_key)

    user = await repo.get_user_by_id(user_id)
    return JSONResponse(_user_response(user))
