"""avatar_image_upload

Clear existing emoji JSON avatar values. The avatar column now stores
S3 object keys (e.g. "avatars/{user_id}.webp") instead of JSON.

Revision ID: a1b2c3d4e5f8
Revises: b9c0d1e2f3a4
Create Date: 2026-04-03 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f8'
down_revision: Union[str, None] = 'b9c0d1e2f3a4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("UPDATE users SET avatar = NULL WHERE avatar IS NOT NULL")


def downgrade() -> None:
    pass  # Cannot restore emoji data from image keys
