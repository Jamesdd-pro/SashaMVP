"""add purchase order system

Revision ID: consolidated_po
Revises: n4o5p6q7r8s9
Create Date: 2025-12-24 13:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'consolidated_po'
down_revision: Union[str, Sequence[str], None] = 'n4o5p6q7r8s9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create purchase order system tables and schema"""
    
    # Drop enum type if it exists (from previous failed migration), then create it
    op.execute("DROP TYPE IF EXISTS purchaseorderstatusenum")
    op.execute("CREATE TYPE purchaseorderstatusenum AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED')")
    
    # Create address_presets table
    op.create_table('address_presets',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('company_name', sa.String(length=255), nullable=True),
        sa.Column('street_address', sa.String(length=255), nullable=True),
        sa.Column('city', sa.String(length=100), nullable=True),
        sa.Column('state', sa.String(length=100), nullable=True),
        sa.Column('postal_code', sa.String(length=20), nullable=True),
        sa.Column('country', sa.String(length=100), nullable=True),
        sa.Column('contact_name', sa.String(length=255), nullable=True),
        sa.Column('contact_phone', sa.String(length=50), nullable=True),
        sa.Column('department', sa.String(length=100), nullable=True),
        sa.Column('tenant_id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create purchase_orders table with all final fields
    op.create_table('purchase_orders',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('po_number', sa.String(length=255), nullable=False),
        sa.Column('sn_number', sa.String(length=255), nullable=True),
        sa.Column('order_date', sa.Date(), nullable=False),
        sa.Column('total_amount', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('currency', sa.String(length=3), server_default='USD', nullable=True),
        sa.Column('items', sa.JSON(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('status', postgresql.ENUM('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', name='purchaseorderstatusenum', create_type=False), 
                  server_default='DRAFT', nullable=False),
        sa.Column('tenant_id', sa.Integer(), nullable=False),
        sa.Column('ship_to_name', sa.String(length=255), nullable=True),
        sa.Column('ship_to_street_address', sa.String(length=255), nullable=True),
        sa.Column('ship_to_city', sa.String(length=100), nullable=True),
        sa.Column('ship_to_state', sa.String(length=100), nullable=True),
        sa.Column('ship_to_postal_code', sa.String(length=20), nullable=True),
        sa.Column('ship_to_country', sa.String(length=100), nullable=True),
        sa.Column('ship_to_contact_name', sa.String(length=255), nullable=True),
        sa.Column('ship_to_contact_phone', sa.String(length=50), nullable=True),
        sa.Column('ship_to_department', sa.String(length=100), nullable=True),
        sa.Column('category', sa.String(length=100), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id'], ),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('po_number', 'tenant_id', name='uq_purchase_orders_po_number_tenant_id')
    )
    
    # Create purchase_order_history table
    op.create_table('purchase_order_history',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('purchase_order_id', sa.Integer(), nullable=False),
        sa.Column('old_status', postgresql.ENUM('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', name='purchaseorderstatusenum', create_type=False), nullable=True),
        sa.Column('new_status', postgresql.ENUM('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', name='purchaseorderstatusenum', create_type=False), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('comment', sa.Text(), nullable=True),
        sa.Column('update_date', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['purchase_order_id'], ['purchase_orders.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create purchase_order_files table
    op.create_table('purchase_order_files',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('purchase_order_id', sa.Integer(), nullable=False),
        sa.Column('file_url', sa.Text(), nullable=False),
        sa.Column('file_type', sa.String(length=100), nullable=True),
        sa.Column('source', sa.String(length=100), nullable=True),
        sa.Column('uploaded_date', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['purchase_order_id'], ['purchase_orders.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create purchase_order_invoices junction table
    op.create_table('purchase_order_invoices',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('purchase_order_id', sa.Integer(), nullable=False),
        sa.Column('invoice_id', sa.Integer(), nullable=False),
        sa.Column('match_percentage', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('linked_date', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['purchase_order_id'], ['purchase_orders.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['invoice_id'], ['invoices.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('purchase_order_id', 'invoice_id', name='uq_purchase_order_invoice')
    )
    
    # Create indexes
    op.create_index('idx_purchase_orders_tenant_id', 'purchase_orders', ['tenant_id'])
    op.create_index('idx_purchase_orders_order_date', 'purchase_orders', ['order_date'])
    op.create_index('idx_purchase_orders_status', 'purchase_orders', ['status'])
    op.create_index('idx_address_presets_tenant_id', 'address_presets', ['tenant_id'])
    op.create_index('idx_purchase_order_history_purchase_order_id', 'purchase_order_history', ['purchase_order_id'])
    op.create_index('idx_purchase_order_history_update_date', 'purchase_order_history', ['update_date'])


def downgrade() -> None:
    """Remove purchase order system tables and schema"""
    
    # Drop indexes
    op.drop_index('idx_purchase_order_history_update_date', table_name='purchase_order_history')
    op.drop_index('idx_purchase_order_history_purchase_order_id', table_name='purchase_order_history')
    op.drop_index('idx_address_presets_tenant_id', table_name='address_presets')
    op.drop_index('idx_purchase_orders_status', table_name='purchase_orders')
    op.drop_index('idx_purchase_orders_order_date', table_name='purchase_orders')
    op.drop_index('idx_purchase_orders_tenant_id', table_name='purchase_orders')
    
    # Drop tables
    op.drop_table('purchase_order_invoices')
    op.drop_table('purchase_order_files')
    op.drop_table('purchase_order_history')
    op.drop_table('purchase_orders')
    op.drop_table('address_presets')
    
    # Drop enum type
    op.execute("DROP TYPE IF EXISTS purchaseorderstatusenum")


