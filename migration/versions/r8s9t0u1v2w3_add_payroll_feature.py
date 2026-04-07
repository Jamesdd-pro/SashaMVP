"""add payroll feature

Revision ID: r8s9t0u1v2w3
Revises: q7r8s9t0u1v2
Create Date: 2026-01-15 19:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'r8s9t0u1v2w3'
down_revision: Union[str, Sequence[str], None] = 'q7r8s9t0u1v2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    connection = op.get_bind()
    
    # Add payroll feature to all existing tenants
    connection.execute(
        sa.text("""
            INSERT INTO tenant_features (tenant_id, feature_name, is_enabled, created_at, updated_at)
            SELECT id, 'payroll', true, now(), now()
            FROM tenants
            ON CONFLICT (tenant_id, feature_name) DO UPDATE
            SET is_enabled = true, updated_at = now()
        """)
    )


def downgrade() -> None:
    connection = op.get_bind()
    
    # Remove payroll feature from all tenants
    connection.execute(
        sa.text("""
            DELETE FROM tenant_features WHERE feature_name = 'payroll'
        """)
    )
