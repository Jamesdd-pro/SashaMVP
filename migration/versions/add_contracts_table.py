"""add contracts table

Revision ID: add_contracts
Revises: consolidated_po
Create Date: 2025-01-15 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'add_contracts'
down_revision: Union[str, Sequence[str], None] = 'afacc7aef24a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create contracts table"""
    
    # Create enum type for contract status (only if it doesn't exist)
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE contractstatusenum AS ENUM ('PENDING_FOR_APPROVAL', 'APPROVED', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """)
    
    # Create enum type for billing frequency (only if it doesn't exist)
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE contractbillingfrequencyenum AS ENUM ('MONTHLY', 'QUARTERLY', 'YEARLY', 'ONE_TIME');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """)
    
    # Create contracts table using raw SQL to avoid SQLAlchemy trying to create enums
    op.execute("""
        CREATE TABLE IF NOT EXISTS contracts (
            id SERIAL PRIMARY KEY,
            vendor VARCHAR(255) NOT NULL,
            tax_id VARCHAR(100),
            billing_frequency contractbillingfrequencyenum NOT NULL,
            amount NUMERIC(10, 2) NOT NULL,
            contract_term VARCHAR(255),
            department VARCHAR(100),
            tax_rate NUMERIC(5, 2),
            tax_treatment VARCHAR(100),
            payment_terms VARCHAR(255),
            contact_name VARCHAR(255),
            contact_email VARCHAR(255),
            vendor_address TEXT,
            status contractstatusenum NOT NULL DEFAULT 'PENDING_FOR_APPROVAL',
            tenant_id INTEGER NOT NULL,
            created_by INTEGER,
            updated_by INTEGER,
            created_at TIMESTAMP NOT NULL DEFAULT now(),
            updated_at TIMESTAMP NOT NULL DEFAULT now(),
            contract_start_date DATE NOT NULL,
            contract_end_date DATE NOT NULL,
            FOREIGN KEY (tenant_id) REFERENCES tenants(id),
            FOREIGN KEY (created_by) REFERENCES users(id),
            FOREIGN KEY (updated_by) REFERENCES users(id)
        );
    """)
    
    # Create indexes
    op.create_index('idx_contracts_tenant_id', 'contracts', ['tenant_id'], if_not_exists=True)
    op.create_index('idx_contracts_status', 'contracts', ['status'], if_not_exists=True)
    op.create_index('idx_contracts_contract_start_date', 'contracts', ['contract_start_date'], if_not_exists=True)
    op.create_index('idx_contracts_contract_end_date', 'contracts', ['contract_end_date'], if_not_exists=True)


def downgrade() -> None:
    """Remove contracts table"""
    
    # Drop indexes
    op.drop_index('idx_contracts_contract_end_date', table_name='contracts')
    op.drop_index('idx_contracts_contract_start_date', table_name='contracts')
    op.drop_index('idx_contracts_status', table_name='contracts')
    op.drop_index('idx_contracts_tenant_id', table_name='contracts')
    
    # Drop table
    op.drop_table('contracts')
    
    # Drop enum types
    op.execute("DROP TYPE IF EXISTS contractstatusenum")
    op.execute("DROP TYPE IF EXISTS contractbillingfrequencyenum")

