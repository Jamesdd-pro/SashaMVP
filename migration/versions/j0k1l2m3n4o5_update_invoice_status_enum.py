"""update invoice status enum

Revision ID: j0k1l2m3n4o5
Revises: i9j0k1l2m3n4
Create Date: 2025-11-09 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'j0k1l2m3n4o5'
down_revision: Union[str, Sequence[str], None] = 'i9j0k1l2m3n4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None



def upgrade():
    conn = op.get_bind()
    
    # В PostgreSQL нельзя добавить значение в enum внутри транзакции,
    # поэтому нужно завершить текущую транзакцию
    conn.execute(sa.text("COMMIT"))
    
    # Проверяем и добавляем новые значения в enum
    # В PostgreSQL нет IF NOT EXISTS для ALTER TYPE ADD VALUE,
    # поэтому проверяем существование через запрос к pg_enum
    def enum_value_exists(enum_name: str, value: str) -> bool:
        result = conn.execute(
            sa.text("""
                SELECT EXISTS (
                    SELECT 1 FROM pg_enum 
                    WHERE enumlabel = :value 
                    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = :enum_name)
                )
            """),
            {"value": value, "enum_name": enum_name}
        )
        return result.scalar()
    
    # Добавляем новые значения в enum, если их еще нет
    new_values = ['NEW', 'REVIEW', 'APPROVED', 'REJECTED']
    for value in new_values:
        if not enum_value_exists('invoicestatusenum', value):
            conn.execute(sa.text(f"ALTER TYPE invoicestatusenum ADD VALUE '{value}'"))
    
    # Начинаем новую транзакцию для обновления данных
    conn.execute(sa.text("BEGIN"))
    
    # Обновляем данные: заменяем старые значения на новые
    op.execute("UPDATE invoices SET status = 'REVIEW' WHERE status = 'TO_VERIFY'")
    op.execute("UPDATE invoices SET status = 'APPROVED' WHERE status = 'VERIFIED'")

def downgrade() -> None:
    op.execute("UPDATE invoices SET status = 'TO_VERIFY' WHERE status = 'REVIEW'")
    op.execute("UPDATE invoices SET status = 'VERIFIED' WHERE status = 'APPROVED'")
    
    # Удаляем новые значения (если они не используются)
    # В PostgreSQL нельзя напрямую удалить значение из enum, поэтому оставляем их

