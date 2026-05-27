#!/usr/bin/env python3
"""Create a user directly in the database.

Usage:
    uv run python scripts/create_user.py --email user@example.com --password secret123
    uv run python scripts/create_user.py --email user@example.com --password secret123 --username myname
"""
import argparse
import asyncio
import re
import sys
import uuid

import asyncpg
import bcrypt
from dotenv import load_dotenv

load_dotenv()

from strudel_hub.config import (  # noqa: E402
    DATABASE_URL,
    DB_HOST,
    DB_NAME,
    DB_PASSWORD,
    DB_PORT,
    DB_USER,
)


def _get_dsn() -> str:
    if DATABASE_URL:
        url = DATABASE_URL
        if url.startswith("postgresql+asyncpg://"):
            url = url.replace("postgresql+asyncpg://", "postgresql://", 1)
        return url
    return f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"


async def main():
    parser = argparse.ArgumentParser(description="Create a StrudelHub user")
    parser.add_argument("--email", required=True, help="User email address")
    parser.add_argument("--password", required=True, help="User password")
    parser.add_argument("--username", required=False, help="Username (auto-generated from email if omitted)")
    args = parser.parse_args()

    email = args.email.strip().lower()
    password_hash = bcrypt.hashpw(
        args.password.encode(), bcrypt.gensalt(rounds=12)
    ).decode()
    user_id = uuid.uuid4()

    if args.username:
        username = args.username.strip()
        if not re.match(r"^[a-zA-Z0-9_]{1,30}$", username):
            print("Error: username must be 1-30 alphanumeric/underscore characters", file=sys.stderr)
            sys.exit(1)
    else:
        local = email.split("@")[0]
        username = re.sub(r"[^a-zA-Z0-9_]", "", local)[:26] or "user"

    conn = await asyncpg.connect(_get_dsn())
    try:
        # Check for username conflicts and append suffix if needed
        existing = await conn.fetch(
            "SELECT username FROM users WHERE lower(username) LIKE $1",
            username.lower() + "%",
        )
        taken = {row["username"].lower() for row in existing}
        candidate = username
        i = 2
        while candidate.lower() in taken:
            candidate = f"{username}{i}"
            i += 1
        username = candidate

        await conn.execute(
            "INSERT INTO users (id, email, password_hash, username) VALUES ($1, $2, $3, $4)",
            user_id,
            email,
            password_hash,
            username,
        )
        print(f"User created: {email} (username: {username}, id: {user_id})")
    except asyncpg.UniqueViolationError:
        print(f"Error: user with email '{email}' already exists", file=sys.stderr)
        sys.exit(1)
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
