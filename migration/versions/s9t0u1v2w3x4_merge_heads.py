"""merge heads

Revision ID: s9t0u1v2w3x4
Revises: f3g4h5i6j7k8, r8s9t0u1v2w3
Create Date: 2026-01-15 19:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 's9t0u1v2w3x4'
down_revision: Union[str, Sequence[str], None] = ('f3g4h5i6j7k8', 'r8s9t0u1v2w3')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
