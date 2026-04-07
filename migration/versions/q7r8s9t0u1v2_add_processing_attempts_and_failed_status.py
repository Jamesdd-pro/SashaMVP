"""add processing_attempts, PROCESSING and FAILED status

Revision ID: q7r8s9t0u1v2
Revises: p6q7r8s9t0u1
Create Date: 2026-01-07 15:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'q7r8s9t0u1v2'
down_revision = 'p6q7r8s9t0u1'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add processing_attempts column
    op.add_column('invoices', sa.Column('processing_attempts', sa.Integer(), server_default='0', nullable=False))
    
    # Add PROCESSING and FAILED to enum (PostgreSQL specific)
    op.execute("ALTER TYPE invoicestatusenum ADD VALUE IF NOT EXISTS 'PROCESSING'")
    op.execute("ALTER TYPE invoicestatusenum ADD VALUE IF NOT EXISTS 'FAILED'")


def downgrade() -> None:
    # Remove processing_attempts column
    op.drop_column('invoices', 'processing_attempts')
    
    # Note: Cannot remove enum value in PostgreSQL easily

