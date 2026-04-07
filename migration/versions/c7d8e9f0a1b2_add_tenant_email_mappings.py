"""add tenant_email_mappings table

Revision ID: c7d8e9f0a1b2
Revises: b6ad1c88ab79
Create Date: 2026-01-18 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c7d8e9f0a1b2'
down_revision: Union[str, Sequence[str], None] = 'b6ad1c88ab79'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create tenant_email_mappings table
    op.create_table('tenant_email_mappings',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('tenant_id', sa.Integer(), nullable=False),
        sa.Column('sender_email', sa.String(length=255), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('sender_email', name='uq_tenant_email_mappings_sender_email')
    )
    
    # Create index for faster lookups
    op.create_index('idx_tenant_email_mappings_sender_email', 'tenant_email_mappings', ['sender_email'])
    op.create_index('idx_tenant_email_mappings_tenant_id', 'tenant_email_mappings', ['tenant_id'])


def downgrade() -> None:
    op.drop_index('idx_tenant_email_mappings_tenant_id', table_name='tenant_email_mappings')
    op.drop_index('idx_tenant_email_mappings_sender_email', table_name='tenant_email_mappings')
    op.drop_table('tenant_email_mappings')
