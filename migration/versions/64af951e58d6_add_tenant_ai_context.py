"""add tenant ai context

Revision ID: 64af951e58d6
Revises: n4o5p6q7r8s9
Create Date: 2025-12-24 20:34:51.574525

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '64af951e58d6'
down_revision: Union[str, Sequence[str], None] = 'n4o5p6q7r8s9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create tenant_ai_contexts table for personalized AI context per hotel."""
    op.create_table('tenant_ai_contexts',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('tenant_id', sa.Integer(), nullable=False),
        sa.Column('custom_instructions', sa.Text(), nullable=True),
        sa.Column('category_rules', sa.JSON(), nullable=True),
        sa.Column('known_vendors', sa.JSON(), nullable=True),
        sa.Column('learned_patterns', sa.JSON(), nullable=True),
        sa.Column('few_shot_examples', sa.JSON(), nullable=True),
        sa.Column('gemini_cache_id', sa.String(length=255), nullable=True),
        sa.Column('gemini_cache_expires_at', sa.DateTime(), nullable=True),
        sa.Column('context_version', sa.Integer(), server_default='1', nullable=False),
        sa.Column('total_invoices_processed', sa.Integer(), server_default='0', nullable=False),
        sa.Column('total_corrections_learned', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('tenant_id')
    )
    op.create_index('ix_tenant_ai_contexts_tenant_id', 'tenant_ai_contexts', ['tenant_id'], unique=True)


def downgrade() -> None:
    """Drop tenant_ai_contexts table."""
    op.drop_index('ix_tenant_ai_contexts_tenant_id', table_name='tenant_ai_contexts')
    op.drop_table('tenant_ai_contexts')
