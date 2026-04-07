"""increase invoice_line description length

Revision ID: o5p6q7r8s9t0
Revises: n4o5p6q7r8s9
Create Date: 2026-01-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'o5p6q7r8s9t0'
down_revision: Union[str, None] = 'n4o5p6q7r8s9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Increase description column from VARCHAR(255) to VARCHAR(2000)
    op.alter_column(
        'invoice_lines',
        'description',
        type_=sa.String(2000),
        existing_type=sa.String(255),
        existing_nullable=False
    )


def downgrade() -> None:
    op.alter_column(
        'invoice_lines',
        'description',
        type_=sa.String(255),
        existing_type=sa.String(2000),
        existing_nullable=False
    )

