"""add contract_files table

Revision ID: 611e63c1c106
Revises: add_contracts
Create Date: 2025-12-28 07:34:02.689234

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '611e63c1c106'
down_revision: Union[str, Sequence[str], None] = 'add_contracts'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add contract_files table"""
    # Create enum type for contract file type (only if it doesn't exist)
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE contractfiletypeenum AS ENUM ('PDF', 'IMAGE');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """)
    
    # Create enum type for contract file source (only if it doesn't exist)
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE contractfilesourceenum AS ENUM ('MANUAL_UPLOAD');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """)
    
    # Create contract_files table
    op.execute("""
        CREATE TABLE IF NOT EXISTS contract_files (
            id SERIAL PRIMARY KEY,
            contract_id INTEGER NOT NULL,
            file_url TEXT NOT NULL,
            file_type contractfiletypeenum NOT NULL,
            source contractfilesourceenum NOT NULL,
            ocr_text TEXT,
            created_at TIMESTAMP NOT NULL DEFAULT now(),
            updated_at TIMESTAMP NOT NULL DEFAULT now(),
            FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
        );
    """)
    
    # Create index
    op.create_index('idx_contract_files_contract_id', 'contract_files', ['contract_id'])


def downgrade() -> None:
    """Remove contract_files table"""
    op.drop_index('idx_contract_files_contract_id', table_name='contract_files')
    op.drop_table('contract_files')
    op.execute("DROP TYPE IF EXISTS contractfiletypeenum")
    op.execute("DROP TYPE IF EXISTS contractfilesourceenum")
