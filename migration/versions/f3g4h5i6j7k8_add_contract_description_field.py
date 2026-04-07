"""add contract_description field

Revision ID: f3g4h5i6j7k8
Revises: e1f2a3b4c5d6
Create Date: 2025-12-28 20:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f3g4h5i6j7k8'
down_revision: Union[str, Sequence[str], None] = 'e1f2a3b4c5d6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add contract_description field to contracts table"""
    op.add_column('contracts', sa.Column('contract_description', sa.Text(), nullable=True))


def downgrade() -> None:
    """Remove contract_description field from contracts table"""
    op.drop_column('contracts', 'contract_description')

