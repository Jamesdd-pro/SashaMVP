"""add NEW status to contractstatusenum

Revision ID: 2e8af88b8960
Revises: 611e63c1c106
Create Date: 2025-12-28 07:46:13.944587

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2e8af88b8960'
down_revision: Union[str, Sequence[str], None] = '611e63c1c106'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add NEW value to contractstatusenum"""
    # Add 'NEW' value to the existing enum type
    op.execute("ALTER TYPE contractstatusenum ADD VALUE IF NOT EXISTS 'NEW'")


def downgrade() -> None:
    """Remove NEW value from contractstatusenum"""
    # Note: PostgreSQL does not support removing enum values directly
    # This would require recreating the enum type
    # For now, we'll leave it as a no-op
    pass
