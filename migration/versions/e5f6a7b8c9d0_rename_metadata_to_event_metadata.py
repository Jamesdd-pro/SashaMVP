"""rename metadata to event_metadata

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2025-01-15 16:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, Sequence[str], None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Проверяем, существует ли колонка metadata, и переименовываем её в event_metadata
    connection = op.get_bind()
    
    # Проверяем, существует ли таблица invoice_events
    inspector = sa.inspect(connection)
    if 'invoice_events' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoice_events')]
        # Переименовываем metadata в event_metadata, если нужно
        if 'metadata' in columns and 'event_metadata' not in columns:
            op.alter_column('invoice_events', 'metadata', new_column_name='event_metadata')


def downgrade() -> None:
    """Downgrade schema."""
    # Возвращаем обратно event_metadata в metadata
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoice_events' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoice_events')]
        if 'event_metadata' in columns and 'metadata' not in columns:
            op.alter_column('invoice_events', 'event_metadata', new_column_name='metadata')

