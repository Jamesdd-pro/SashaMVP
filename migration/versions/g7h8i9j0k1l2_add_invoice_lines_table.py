"""add invoice_lines table

Revision ID: g7h8i9j0k1l2
Revises: f6a7b8c9d0e1
Create Date: 2025-11-09 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'g7h8i9j0k1l2'
down_revision: Union[str, Sequence[str], None] = 'f6a7b8c9d0e1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Создаем таблицу invoice_lines
    op.create_table('invoice_lines',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('invoice_id', sa.Integer(), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=False),
        sa.Column('quantity', sa.Numeric(precision=10, scale=2), nullable=False, server_default='1'),
        sa.Column('unit_price', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('total_amount', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('vat_rate', sa.Numeric(precision=4, scale=2), nullable=True),
        sa.Column('usali_category', sa.String(length=255), nullable=True),
        sa.Column('expense_account', sa.String(length=255), nullable=True),
        sa.Column('department', sa.String(length=255), nullable=True),
        sa.Column('ai_confidence', sa.Numeric(precision=3, scale=2), nullable=True),
        sa.Column('ai_reasoning', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['invoice_id'], ['invoices.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Добавляем индексы
    op.create_index('idx_invoice_lines_invoice_id', 'invoice_lines', ['invoice_id'])
    
    # Обновляем таблицу invoices: добавляем usali_categories_summary и удаляем usali_category
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoices' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoices')]
        
        # Добавляем usali_categories_summary, если его нет
        if 'usali_categories_summary' not in columns:
            op.add_column('invoices', sa.Column('usali_categories_summary', postgresql.ARRAY(sa.String()), nullable=True))
        
        # Мигрируем данные из usali_category в usali_categories_summary, если нужно
        # (можно добавить SQL для миграции данных, если требуется)
        
        # Удаляем usali_category, если он есть (заменяем на usali_categories_summary)
        # ВАЖНО: Не удаляем колонку сразу, чтобы не потерять данные
        # Можно удалить в отдельной миграции после проверки
        # if 'usali_category' in columns:
        #     op.drop_column('invoices', 'usali_category')


def downgrade() -> None:
    """Downgrade schema."""
    # Удаляем индексы
    op.drop_index('idx_invoice_lines_invoice_id', table_name='invoice_lines')
    
    # Удаляем таблицу invoice_lines
    op.drop_table('invoice_lines')
    
    # Удаляем usali_categories_summary из invoices
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    
    if 'invoices' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('invoices')]
        if 'usali_categories_summary' in columns:
            op.drop_column('invoices', 'usali_categories_summary')

