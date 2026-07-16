"""add_scrape_attempts_table

Revision ID: c3d4e5f6a7b8
Revises: b1c2d3e4f5a6
Create Date: 2026-07-07 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, Sequence[str], None] = 'b1c2d3e4f5a6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'scrape_attempts',
        sa.Column('session_id', sa.UUID(), nullable=True),
        sa.Column('url', sa.Text(), nullable=False),
        sa.Column('domain', sa.String(length=256), nullable=True),
        sa.Column('adapter', sa.String(length=64), nullable=False),
        sa.Column('success', sa.Boolean(), nullable=False),
        sa.Column('latency_ms', sa.Integer(), nullable=True),
        sa.Column('text_length', sa.Integer(), nullable=True),
        sa.Column('error', sa.Text(), nullable=True),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_scrape_attempts_domain_adapter', 'scrape_attempts', ['domain', 'adapter'])
    op.create_index('ix_scrape_attempts_session_id', 'scrape_attempts', ['session_id'])


def downgrade() -> None:
    op.drop_index('ix_scrape_attempts_session_id', table_name='scrape_attempts')
    op.drop_index('ix_scrape_attempts_domain_adapter', table_name='scrape_attempts')
    op.drop_table('scrape_attempts')
