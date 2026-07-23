"""add search logs table

Revision ID: g2h3i4j5k6l7
Revises: f1a2b3c4d5e6
Create Date: 2026-07-23 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = 'g2h3i4j5k6l7'
down_revision = 'f1a2b3c4d5e6'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('search_logs',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('session_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('query', sa.Text(), nullable=False),
        sa.Column('status', sa.String(length=32), nullable=False),
        sa.Column('products_found', sa.Integer(), nullable=True),
        sa.Column('sellers_found', sa.Integer(), nullable=True),
        sa.Column('queries_generated', sa.Integer(), nullable=True),
        sa.Column('generated_queries', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('product_links', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('seller_links', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('search_method', sa.String(length=64), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_search_logs_session_id'), 'search_logs', ['session_id'], unique=False)
    op.create_index(op.f('ix_search_logs_created_at'), 'search_logs', ['created_at'], unique=False)


def downgrade():
    op.drop_index(op.f('ix_search_logs_created_at'), table_name='search_logs')
    op.drop_index(op.f('ix_search_logs_session_id'), table_name='search_logs')
    op.drop_table('search_logs')
