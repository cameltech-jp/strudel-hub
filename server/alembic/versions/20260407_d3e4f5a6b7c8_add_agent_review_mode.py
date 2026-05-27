"""add_agent_review_mode

Add agent_mode and draft columns to strudel_sessions for the agent code
review feature.  When agent_mode='review', agent code pushes are stored
as drafts that the session owner must accept or decline.

Revision ID: d3e4f5a6b7c8
Revises: c2d3e4f5a6b7
Create Date: 2026-04-07 12:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d3e4f5a6b7c8"
down_revision: Union[str, None] = "c2d3e4f5a6b7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "strudel_sessions",
        sa.Column(
            "agent_mode",
            sa.String(10),
            server_default="auto",
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "ck_sessions_agent_mode",
        "strudel_sessions",
        "agent_mode IN ('auto', 'review')",
    )
    op.add_column(
        "strudel_sessions",
        sa.Column("draft_code", sa.Text(), nullable=True),
    )
    op.add_column(
        "strudel_sessions",
        sa.Column(
            "draft_created_at",
            sa.TIMESTAMP(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("strudel_sessions", "draft_created_at")
    op.drop_column("strudel_sessions", "draft_code")
    op.drop_constraint(
        "ck_sessions_agent_mode", "strudel_sessions", type_="check",
    )
    op.drop_column("strudel_sessions", "agent_mode")
