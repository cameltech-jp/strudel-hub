import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

# Server
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

# Authentication (JWT + per-user API keys)
JWT_SECRET = os.getenv("JWT_SECRET", "")
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "720"))  # 30 days
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
COOKIE_NAME = "strudel_session"
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173")

# Database
DATABASE_URL = os.getenv("DATABASE_URL", "")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = os.getenv("DB_NAME", "strudel_local")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_MIN_POOL_SIZE = int(os.getenv("DB_MIN_POOL_SIZE", "2"))
DB_MAX_POOL_SIZE = int(os.getenv("DB_MAX_POOL_SIZE", "10"))

# Email (SendGrid)
SENDGRID_API_KEY = os.getenv("SENDGRID_API_KEY", "")
EMAIL_FROM = os.getenv("EMAIL_FROM", "info@cameltech.jp")
APP_BASE_URL = os.getenv("APP_BASE_URL", "http://localhost:5173")

# S3 (Avatar uploads)
AVATAR_BUCKET_NAME = os.getenv("AVATAR_BUCKET_NAME", "")
AVATAR_BUCKET_REGION = os.getenv("AVATAR_BUCKET_REGION", "ap-northeast-1")


def avatar_url(key: str | None) -> str | None:
    """Construct a public S3 URL from an avatar object key."""
    if not key or not AVATAR_BUCKET_NAME:
        return None
    return f"https://{AVATAR_BUCKET_NAME}.s3.{AVATAR_BUCKET_REGION}.amazonaws.com/{key}"


# Static files (built React SPA)
STATIC_DIR = Path(__file__).parent / "static"
