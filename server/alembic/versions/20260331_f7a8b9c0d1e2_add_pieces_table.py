"""add_pieces_table

Revision ID: f7a8b9c0d1e2
Revises: e6f7a8b9c0d1
Create Date: 2026-03-31 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f7a8b9c0d1e2'
down_revision: Union[str, None] = 'e6f7a8b9c0d1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "pieces",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "session_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey("strudel_sessions.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column(
            "user_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("code", sa.Text, nullable=False),
        sa.Column(
            "tags",
            sa.ARRAY(sa.Text),
            nullable=False,
            server_default="{}",
        ),
        sa.Column(
            "play_count",
            sa.Integer,
            nullable=False,
            server_default="0",
        ),
        sa.Column(
            "featured",
            sa.Boolean,
            nullable=False,
            server_default=sa.false(),
        ),
        sa.Column(
            "published_at",
            sa.TIMESTAMP(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.TIMESTAMP(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    op.create_index(
        "idx_pieces_published_at",
        "pieces",
        [sa.text("published_at DESC")],
    )
    op.create_index(
        "idx_pieces_play_count",
        "pieces",
        [sa.text("play_count DESC")],
    )
    op.create_index("idx_pieces_user_id", "pieces", ["user_id"])
    op.create_index(
        "idx_pieces_tags",
        "pieces",
        ["tags"],
        postgresql_using="gin",
    )


def downgrade() -> None:
    op.drop_index("idx_pieces_tags", table_name="pieces")
    op.drop_index("idx_pieces_user_id", table_name="pieces")
    op.drop_index("idx_pieces_play_count", table_name="pieces")
    op.drop_index("idx_pieces_published_at", table_name="pieces")
    op.drop_table("pieces")
