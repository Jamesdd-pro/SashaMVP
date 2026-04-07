"""rename usali classifications to usali categories

Revision ID: k1l2m3n4o5p6
Revises: j0k1l2m3n4o5
Create Date: 2025-11-09 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'k1l2m3n4o5p6'
down_revision: Union[str, Sequence[str], None] = 'j0k1l2m3n4o5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Переименовываем таблицу
    op.rename_table('usaliclassifications', 'usali_categories')
    
    # Переименовываем foreign key constraint в accounting_entries
    op.drop_constraint('accounting_entries_usali_classification_id_fkey', 'accounting_entries', type_='foreignkey')
    op.create_foreign_key(
        'accounting_entries_usali_classification_id_fkey',
        'accounting_entries',
        'usali_categories',
        ['usali_classification_id'],
        ['id']
    )


def downgrade() -> None:
    # Возвращаем foreign key constraint
    op.drop_constraint('accounting_entries_usali_classification_id_fkey', 'accounting_entries', type_='foreignkey')
    op.create_foreign_key(
        'accounting_entries_usali_classification_id_fkey',
        'accounting_entries',
        'usaliclassifications',
        ['usali_classification_id'],
        ['id']
    )
    
    # Возвращаем имя таблицы
    op.rename_table('usali_categories', 'usaliclassifications')

