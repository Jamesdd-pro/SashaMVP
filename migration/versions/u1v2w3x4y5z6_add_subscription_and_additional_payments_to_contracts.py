"""add subscription_payment and additional_payments to contracts

Revision ID: u1v2w3x4y5z6
Revises: t0u1v2w3x4y5
Create Date: 2026-01-16 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'u1v2w3x4y5z6'
down_revision: Union[str, Sequence[str], None] = 't0u1v2w3x4y5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add subscription_payment and additional_payments fields to contracts table"""
    op.add_column('contracts', sa.Column('subscription_payment', sa.Numeric(10, 2), nullable=True))
    op.add_column('contracts', sa.Column('additional_payments', sa.Numeric(10, 2), nullable=True))


def downgrade() -> None:
    """Remove subscription_payment and additional_payments fields from contracts table"""
    op.drop_column('contracts', 'additional_payments')
    op.drop_column('contracts', 'subscription_payment')

