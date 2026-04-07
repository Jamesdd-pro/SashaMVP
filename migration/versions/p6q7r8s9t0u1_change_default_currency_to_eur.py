"""change default currency to EUR

Revision ID: p6q7r8s9t0u1
Revises: o5p6q7r8s9t0
Create Date: 2026-01-07 14:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'p6q7r8s9t0u1'
down_revision = 'o5p6q7r8s9t0'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Change default currency from USD to EUR for invoices
    op.alter_column('invoices', 'currency',
               existing_type=sa.VARCHAR(length=3),
               server_default='EUR',
               existing_nullable=True)
    
    # Change default currency from USD to EUR for purchase_orders
    op.alter_column('purchase_orders', 'currency',
               existing_type=sa.VARCHAR(length=3),
               server_default='EUR',
               existing_nullable=True)


def downgrade() -> None:
    # Revert default currency back to USD for invoices
    op.alter_column('invoices', 'currency',
               existing_type=sa.VARCHAR(length=3),
               server_default='USD',
               existing_nullable=True)
    
    # Revert default currency back to USD for purchase_orders
    op.alter_column('purchase_orders', 'currency',
               existing_type=sa.VARCHAR(length=3),
               server_default='USD',
               existing_nullable=True)

