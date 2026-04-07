"""add HALF_YEARLY and CUSTOM to billing frequency enum and billing_interval_months field

Revision ID: v2w3x4y5z6a7
Revises: u1v2w3x4y5z6
Create Date: 2026-01-16 11:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'v2w3x4y5z6a7'
down_revision: Union[str, Sequence[str], None] = 'u1v2w3x4y5z6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add HALF_YEARLY and CUSTOM to billing frequency enum and add billing_interval_months field"""
    # Add 'HALF_YEARLY' value to the existing enum type
    op.execute("ALTER TYPE contractbillingfrequencyenum ADD VALUE IF NOT EXISTS 'HALF_YEARLY'")
    
    # Add 'CUSTOM' value to the existing enum type
    op.execute("ALTER TYPE contractbillingfrequencyenum ADD VALUE IF NOT EXISTS 'CUSTOM'")
    
    # Add billing_interval_months column to contracts table
    op.add_column('contracts', sa.Column('billing_interval_months', sa.Integer(), nullable=True))


def downgrade() -> None:
    """Remove billing_interval_months field (enum values cannot be removed in PostgreSQL)"""
    op.drop_column('contracts', 'billing_interval_months')
    # Note: PostgreSQL does not support removing enum values directly
    # This would require recreating the enum type and all columns that use it
    # For now, we'll leave the enum values as-is

