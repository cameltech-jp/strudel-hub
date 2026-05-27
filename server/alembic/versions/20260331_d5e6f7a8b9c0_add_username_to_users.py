"""add_username_to_users

Revision ID: d5e6f7a8b9c0
Revises: c4e5f6a7b8d9
Create Date: 2026-03-31 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd5e6f7a8b9c0'
down_revision: Union[str, None] = 'c4e5f6a7b8d9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add columns — username nullable initially for backfill
    op.add_column("users", sa.Column("username", sa.String(30), nullable=True))
    op.add_column(
        "users",
        sa.Column(
            "username_changed",
            sa.Boolean,
            server_default=sa.text("false"),
            nullable=False,
        ),
    )

    # Backfill existing users: derive username from email prefix
    # Oldest user per prefix gets the clean name; subsequent get base2, base3, etc.
    op.execute(sa.text("""
        WITH ranked AS (
            SELECT
                id,
                COALESCE(
                    NULLIF(LEFT(REGEXP_REPLACE(SPLIT_PART(email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'), 26), ''),
                    'user'
                ) AS base,
                ROW_NUMBER() OVER (
                    PARTITION BY LOWER(COALESCE(
                        NULLIF(LEFT(REGEXP_REPLACE(SPLIT_PART(email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'), 26), ''),
                        'user'
                    ))
                    ORDER BY created_at ASC
                ) AS rn
            FROM users
        ),
        assigned AS (
            SELECT
                id,
                CASE
                    WHEN rn = 1 THEN base
                    ELSE base || (rn)::text
                END AS username
            FROM ranked
        )
        UPDATE users u SET username = a.username FROM assigned a WHERE u.id = a.id
    """))

    # Now enforce NOT NULL and add case-insensitive unique index
    op.alter_column("users", "username", nullable=False)
    op.create_index(
        "idx_users_username", "users", [sa.text("lower(username)")], unique=True
    )


def downgrade() -> None:
    op.drop_index("idx_users_username", table_name="users")
    op.drop_column("users", "username_changed")
    op.drop_column("users", "username")
