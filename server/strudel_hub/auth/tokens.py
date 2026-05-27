import hashlib
import uuid
from datetime import datetime, timedelta, timezone

import jwt

from strudel_hub.config import JWT_EXPIRE_HOURS, JWT_SECRET

_ALGORITHM = "HS256"
_CONFIRM_EXPIRE_HOURS = 24
_RESET_EXPIRE_HOURS = 1


def create_access_token(user_id: uuid.UUID) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS)
    return jwt.encode(
        {"sub": str(user_id), "exp": expire}, JWT_SECRET, algorithm=_ALGORITHM
    )


def decode_access_token(token: str) -> uuid.UUID | None:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[_ALGORITHM])
        if payload.get("purpose"):
            return None
        return uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def create_confirmation_token(user_id: uuid.UUID) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=_CONFIRM_EXPIRE_HOURS)
    return jwt.encode(
        {"sub": str(user_id), "purpose": "email_confirm", "exp": expire},
        JWT_SECRET,
        algorithm=_ALGORITHM,
    )


def decode_confirmation_token(token: str) -> uuid.UUID | None:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[_ALGORITHM])
        if payload.get("purpose") != "email_confirm":
            return None
        return uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def password_fingerprint(password_hash: str) -> str:
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def create_reset_token(user_id: uuid.UUID, password_hash: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=_RESET_EXPIRE_HOURS)
    return jwt.encode(
        {
            "sub": str(user_id),
            "purpose": "password_reset",
            "pfp": password_fingerprint(password_hash),
            "exp": expire,
        },
        JWT_SECRET,
        algorithm=_ALGORITHM,
    )


def decode_reset_token(token: str) -> tuple[uuid.UUID, str] | None:
    """Returns (user_id, password_fingerprint) or None."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[_ALGORITHM])
        if payload.get("purpose") != "password_reset":
            return None
        pfp = payload.get("pfp")
        if not pfp:
            return None
        return uuid.UUID(payload["sub"]), pfp
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
