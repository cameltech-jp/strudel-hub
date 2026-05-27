"""add_piece_likes

Revision ID: a8b9c0d1e2f3
Revises: f7a8b9c0d1e2
Create Date: 2026-03-31 16:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a8b9c0d1e2f3'
down_revision: Union[str, None] = 'f7a8b9c0d1e2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "piece_likes",
        sa.Column(
            "piece_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey("pieces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.TIMESTAMP(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.PrimaryKeyConstraint("piece_id", "user_id"),
    )

    op.create_index(
        "idx_piece_likes_user_id",
        "piece_likes",
        ["user_id"],
    )


def downgrade() -> None:
    op.drop_index("idx_piece_likes_user_id", table_name="piece_likes")
    op.drop_table("piece_likes")
