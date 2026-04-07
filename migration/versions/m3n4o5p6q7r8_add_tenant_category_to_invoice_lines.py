"""add tenant usali category to invoice lines

Revision ID: m3n4o5p6q7r8
Revises: l2m3n4o5p6q7
Create Date: 2025-11-09 17:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'm3n4o5p6q7r8'
down_revision: Union[str, Sequence[str], None] = 'l2m3n4o5p6q7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Добавляем колонку tenant_usali_category_id в invoice_lines
    op.add_column('invoice_lines', sa.Column('tenant_usali_category_id', sa.Integer(), nullable=True))
    
    # Создаем foreign key constraint
    op.create_foreign_key(
        'invoice_lines_tenant_usali_category_id_fkey',
        'invoice_lines',
        'tenant_usali_categories',
        ['tenant_usali_category_id'],
        ['id']
    )
    
    # Создаем индекс для быстрого поиска
    op.create_index('ix_invoice_lines_tenant_usali_category_id', 'invoice_lines', ['tenant_usali_category_id'])


def downgrade() -> None:
    # Удаляем индекс
    op.drop_index('ix_invoice_lines_tenant_usali_category_id', table_name='invoice_lines')
    
    # Удаляем foreign key constraint
    op.drop_constraint('invoice_lines_tenant_usali_category_id_fkey', 'invoice_lines', type_='foreignkey')
    
    # Удаляем колонку
    op.drop_column('invoice_lines', 'tenant_usali_category_id')

