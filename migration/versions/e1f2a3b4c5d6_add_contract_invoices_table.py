"""add contract_invoices table

Revision ID: e1f2a3b4c5d6
Revises: dac10e4d5888
Create Date: 2025-12-28 19:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e1f2a3b4c5d6'
down_revision: Union[str, Sequence[str], None] = 'dac10e4d5888'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add contract_invoices table"""
    # Create contract_invoices junction table
    op.create_table('contract_invoices',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('contract_id', sa.Integer(), nullable=False),
        sa.Column('invoice_id', sa.Integer(), nullable=False),
        sa.Column('match_percentage', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('linked_date', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['contract_id'], ['contracts.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['invoice_id'], ['invoices.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('contract_id', 'invoice_id', name='uq_contract_invoice')
    )
    
    # Create index for faster lookups
    op.create_index('idx_contract_invoices_contract_id', 'contract_invoices', ['contract_id'])


def downgrade() -> None:
    """Remove contract_invoices table"""
    # Drop index
    op.drop_index('idx_contract_invoices_contract_id', table_name='contract_invoices')
    # Drop table
    op.drop_table('contract_invoices')

