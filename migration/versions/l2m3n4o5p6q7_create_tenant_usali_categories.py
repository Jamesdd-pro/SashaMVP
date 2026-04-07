"""create tenant usali categories

Revision ID: l2m3n4o5p6q7
Revises: k1l2m3n4o5p6
Create Date: 2025-11-09 16:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'l2m3n4o5p6q7'
down_revision: Union[str, Sequence[str], None] = 'k1l2m3n4o5p6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Создаем таблицу tenant_usali_categories
    op.create_table(
        'tenant_usali_categories',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('expense_name', sa.String(), nullable=False),
        sa.Column('category', sa.String(), nullable=False),
        sa.Column('cost_type', sa.String(), server_default="'FIXED'", nullable=False),
        sa.Column('tenant_id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('expense_name', 'tenant_id', name='uq_tenant_usali_categories_expense_tenant')
    )
    
    # Создаем индекс для tenant_id для быстрого поиска
    op.create_index('ix_tenant_usali_categories_tenant_id', 'tenant_usali_categories', ['tenant_id'])
    
    # Копируем данные из usali_categories в tenant_usali_categories для всех существующих тенантов
    # Получаем все тенанты
    connection = op.get_bind()
    tenants = connection.execute(sa.text("SELECT id FROM tenants")).fetchall()
    
    # Для каждого тенанта копируем все категории
    for tenant in tenants:
        tenant_id = tenant[0]
        connection.execute(
            sa.text("""
                INSERT INTO tenant_usali_categories (expense_name, category, cost_type, tenant_id, created_at, updated_at)
                SELECT expense_name, category, cost_type, :tenant_id, created_at, updated_at
                FROM usali_categories
            """),
            {"tenant_id": tenant_id}
        )
    
    # Обновляем foreign key в accounting_entries на tenant_usali_categories
    # Сначала нужно найти соответствующие записи в tenant_usali_categories
    # Это сложно, так как нужно сопоставить по expense_name и tenant_id
    # Пока оставим старую связь, но добавим новую колонку
    op.add_column('accounting_entries', sa.Column('tenant_usali_category_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'accounting_entries_tenant_usali_category_id_fkey',
        'accounting_entries',
        'tenant_usali_categories',
        ['tenant_usali_category_id'],
        ['id']
    )


def downgrade() -> None:
    # Удаляем foreign key и колонку
    op.drop_constraint('accounting_entries_tenant_usali_category_id_fkey', 'accounting_entries', type_='foreignkey')
    op.drop_column('accounting_entries', 'tenant_usali_category_id')
    
    # Удаляем индекс
    op.drop_index('ix_tenant_usali_categories_tenant_id', table_name='tenant_usali_categories')
    
    # Удаляем таблицу
    op.drop_table('tenant_usali_categories')
