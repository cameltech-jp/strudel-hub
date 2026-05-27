"""drop_username_changed

Remove the username_changed column from users table.
Users can now change their username as many times as they want.

Revision ID: c2d3e4f5a6b7
Revises: a1b2c3d4e5f8
Create Date: 2026-04-03 18:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c2d3e4f5a6b7"
down_revision: Union[str, None] = "a1b2c3d4e5f8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_column("users", "username_changed")


def downgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "username_changed",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
