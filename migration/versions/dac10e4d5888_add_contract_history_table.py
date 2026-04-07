"""add contract_history table

Revision ID: dac10e4d5888
Revises: d2afe2c4b29c
Create Date: 2025-12-28 13:29:53.482978

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'dac10e4d5888'
down_revision: Union[str, Sequence[str], None] = 'd2afe2c4b29c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add contract_history table"""
    # Create contract_history table
    op.create_table('contract_history',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('contract_id', sa.Integer(), nullable=False),
        sa.Column('old_status', postgresql.ENUM('NEW', 'PROCESSING', 'PENDING_FOR_APPROVAL', 'APPROVED', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED', name='contractstatusenum', create_type=False), nullable=True),
        sa.Column('new_status', postgresql.ENUM('NEW', 'PROCESSING', 'PENDING_FOR_APPROVAL', 'APPROVED', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED', name='contractstatusenum', create_type=False), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('comment', sa.Text(), nullable=True),
        sa.Column('update_date', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['contract_id'], ['contracts.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('idx_contract_history_contract_id', 'contract_history', ['contract_id'])


def downgrade() -> None:
    """Remove contract_history table"""
    op.execute("DROP INDEX IF EXISTS idx_contract_history_contract_id")
    op.execute("DROP TABLE IF EXISTS contract_history")
