"""add referencia and discount to invoice_lines

Revision ID: i9j0k1l2m3n4
Revises: h8i9j0k1l2m3
Create Date: 2025-11-09 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'i9j0k1l2m3n4'
down_revision: Union[str, Sequence[str], None] = 'h8i9j0k1l2m3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Добавляем колонки referencia и discount в таблицу invoice_lines
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoice_lines' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoice_lines')]
        
        # Добавляем referencia, если его нет
        if 'referencia' not in columns:
            op.add_column('invoice_lines', sa.Column('referencia', sa.String(length=255), nullable=True))
        
        # Добавляем discount, если его нет
        if 'discount' not in columns:
            op.add_column('invoice_lines', sa.Column('discount', sa.Numeric(precision=5, scale=2), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    # Удаляем колонки referencia и discount из таблицы invoice_lines
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoice_lines' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoice_lines')]
        
        if 'referencia' in columns:
            op.drop_column('invoice_lines', 'referencia')
        
        if 'discount' in columns:
            op.drop_column('invoice_lines', 'discount')

