"""add_form_submissions_and_email_threads

Revision ID: d5e6f7a8b9c0
Revises: c3d4e5f6a7b8
Create Date: 2026-07-07 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'd5e6f7a8b9c0'
down_revision: Union[str, Sequence[str], None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'form_submissions',
        sa.Column('session_id', sa.UUID(), nullable=False),
        sa.Column('url', sa.Text(), nullable=False),
        sa.Column('payload', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('status', sa.String(length=32), nullable=False, server_default='pending'),
        sa.Column('response_text', sa.Text(), nullable=True),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['session_id'], ['search_sessions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_form_submissions_session_id', 'form_submissions', ['session_id'])

    op.create_table(
        'email_threads',
        sa.Column('session_id', sa.UUID(), nullable=False),
        sa.Column('seller_id', sa.UUID(), nullable=True),
        sa.Column('to_email', sa.String(length=256), nullable=False),
        sa.Column('seller_name', sa.String(length=512), nullable=True),
        sa.Column('status', sa.String(length=32), nullable=False, server_default='draft'),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['session_id'], ['search_sessions.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['seller_id'], ['sellers.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_email_threads_session_id', 'email_threads', ['session_id'])
    op.create_index('ix_email_threads_seller_id', 'email_threads', ['seller_id'])

    op.create_table(
        'email_messages',
        sa.Column('thread_id', sa.UUID(), nullable=False),
        sa.Column('subject', sa.Text(), nullable=False),
        sa.Column('body_html', sa.Text(), nullable=True),
        sa.Column('body_text', sa.Text(), nullable=True),
        sa.Column('direction', sa.String(length=16), nullable=False, server_default='outbound'),
        sa.Column('status', sa.String(length=32), nullable=False, server_default='draft'),
        sa.Column('is_reply', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['thread_id'], ['email_threads.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_email_messages_thread_id', 'email_messages', ['thread_id'])


def downgrade() -> None:
    op.drop_index('ix_email_messages_thread_id', table_name='email_messages')
    op.drop_table('email_messages')
    op.drop_index('ix_email_threads_seller_id', table_name='email_threads')
    op.drop_index('ix_email_threads_session_id', table_name='email_threads')
    op.drop_table('email_threads')
    op.drop_index('ix_form_submissions_session_id', table_name='form_submissions')
    op.drop_table('form_submissions')
