"""add_verification_to_sellers

Revision ID: f1a2b3c4d5e6
Revises: e7f8a9b0c1d2
Create Date: 2026-07-12 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'f1a2b3c4d5e6'
down_revision: Union[str, Sequence[str], None] = 'e7f8a9b0c1d2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('sellers', sa.Column('verified', sa.Boolean(), nullable=True))
    op.add_column('sellers', sa.Column('verification_details', sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column('sellers', 'verification_details')
    op.drop_column('sellers', 'verified')
