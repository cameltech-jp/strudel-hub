"""replace_is_public_with_visibility

Revision ID: c4e5f6a7b8d9
Revises: 2d900d4283e4
Create Date: 2026-03-27 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c4e5f6a7b8d9'
down_revision: Union[str, Sequence[str], None] = '2d900d4283e4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'strudel_sessions',
        sa.Column('visibility', sa.String(20), server_default='private', nullable=False),
    )
    op.execute(
        "UPDATE strudel_sessions "
        "SET visibility = CASE WHEN is_public THEN 'public_all' ELSE 'private' END"
    )
    op.create_check_constraint(
        'chk_visibility',
        'strudel_sessions',
        "visibility IN ('private', 'public_read', 'public_all')",
    )
    op.drop_column('strudel_sessions', 'is_public')


def downgrade() -> None:
    op.add_column(
        'strudel_sessions',
        sa.Column(
            'is_public',
            sa.Boolean(),
            server_default=sa.text('false'),
            nullable=False,
        ),
    )
    op.execute(
        "UPDATE strudel_sessions "
        "SET is_public = CASE WHEN visibility != 'private' THEN true ELSE false END"
    )
    op.drop_constraint('chk_visibility', 'strudel_sessions', type_='check')
    op.drop_column('strudel_sessions', 'visibility')
