"""merge heads

Revision ID: afacc7aef24a
Revises: consolidated_po, 64af951e58d6
Create Date: 2025-12-28 07:05:20.390364

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'afacc7aef24a'
down_revision: Union[str, Sequence[str], None] = ('consolidated_po', '64af951e58d6')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
