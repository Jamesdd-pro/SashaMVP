"""remove usali_category from invoices

Revision ID: h8i9j0k1l2m3
Revises: g7h8i9j0k1l2
Create Date: 2025-11-09 11:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'h8i9j0k1l2m3'
down_revision: Union[str, Sequence[str], None] = 'g7h8i9j0k1l2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Удаляем старую колонку usali_category из таблицы invoices
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoices' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoices')]
        
        # Удаляем usali_category, если он существует
        if 'usali_category' in columns:
            op.drop_column('invoices', 'usali_category')


def downgrade() -> None:
    """Downgrade schema."""
    # Восстанавливаем колонку usali_category при откате миграции
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoices' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoices')]
        
        # Добавляем usali_category обратно, если его нет
        if 'usali_category' not in columns:
            op.add_column('invoices', sa.Column('usali_category', sa.String(length=255), nullable=True))

