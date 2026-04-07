"""add PROCESSING status to contractstatusenum

Revision ID: d2afe2c4b29c
Revises: 2e8af88b8960
Create Date: 2025-12-28 08:06:01.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd2afe2c4b29c'
down_revision: Union[str, Sequence[str], None] = '2e8af88b8960'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add PROCESSING value to contractstatusenum"""
    # Add 'PROCESSING' value to the existing enum type
    op.execute("ALTER TYPE contractstatusenum ADD VALUE IF NOT EXISTS 'PROCESSING'")


def downgrade() -> None:
    """Remove PROCESSING value from contractstatusenum"""
    # Note: PostgreSQL does not support removing enum values directly
    # This would require recreating the enum type
    # For now, we'll leave it as a no-op
    pass

