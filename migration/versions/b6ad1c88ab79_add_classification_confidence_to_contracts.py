"""add classification_confidence to contracts

Revision ID: b6ad1c88ab79
Revises: v2w3x4y5z6a7
Create Date: 2026-01-16 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b6ad1c88ab79'
down_revision: Union[str, Sequence[str], None] = 'v2w3x4y5z6a7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add classification_confidence field to contracts table"""
    op.add_column('contracts', sa.Column('classification_confidence', sa.Numeric(3, 2), nullable=True))


def downgrade() -> None:
    """Remove classification_confidence field from contracts table"""
    op.drop_column('contracts', 'classification_confidence')

