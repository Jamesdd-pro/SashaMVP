"""add updated_at to invoice_events

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2025-01-15 17:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f6a7b8c9d0e1'
down_revision: Union[str, Sequence[str], None] = 'e5f6a7b8c9d0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Проверяем, существует ли таблица invoice_events и колонка updated_at
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoice_events' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoice_events')]
        # Добавляем updated_at, если его нет
        if 'updated_at' not in columns:
            op.add_column('invoice_events', sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False))


def downgrade() -> None:
    """Downgrade schema."""
    # Удаляем колонку updated_at, если она существует
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoice_events' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoice_events')]
        if 'updated_at' in columns:
            op.drop_column('invoice_events', 'updated_at')

