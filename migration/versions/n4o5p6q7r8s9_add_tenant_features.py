"""add tenant features

Revision ID: n4o5p6q7r8s9
Revises: m3n4o5p6q7r8
Create Date: 2025-11-10 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'n4o5p6q7r8s9'
down_revision: Union[str, Sequence[str], None] = 'm3n4o5p6q7r8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Check if tenant_features table already exists
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    existing_tables = inspector.get_table_names()
    
    if 'tenant_features' not in existing_tables:
        # Create tenant_features table
        op.create_table(
            'tenant_features',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('tenant_id', sa.Integer(), nullable=False),
            sa.Column('feature_name', sa.String(100), nullable=False),
            sa.Column('is_enabled', sa.Boolean(), server_default='false', nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
            sa.ForeignKeyConstraint(['tenant_id'], ['tenants.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('tenant_id', 'feature_name', name='uq_tenant_features_tenant_feature')
        )
        
        # Create index for tenant_id for fast lookup
        op.create_index('ix_tenant_features_tenant_id', 'tenant_features', ['tenant_id'])
        op.create_index('ix_tenant_features_feature_name', 'tenant_features', ['feature_name'])
    
    # Insert Demo hotel with all features enabled
    # (connection already obtained above, reuse it)
    
    # Check if Demo hotel already exists
    demo_tenant = connection.execute(
        sa.text("SELECT id FROM tenants WHERE name = 'Demo Hotel'")
    ).fetchone()
    
    if not demo_tenant:
        # Create Demo Hotel tenant
        connection.execute(
            sa.text("""
                INSERT INTO tenants (name, is_active, created_at, updated_at)
                VALUES ('Demo Hotel', true, now(), now())
            """)
        )
        # Note: commit handled by alembic transaction
        
        # Get the created tenant ID
        demo_tenant = connection.execute(
            sa.text("SELECT id FROM tenants WHERE name = 'Demo Hotel'")
        ).fetchone()
    
    demo_tenant_id = demo_tenant[0]
    
    # Add all existing users to Demo Hotel as VIEWER
    # Get all users
    all_users = connection.execute(
        sa.text("SELECT id FROM users")
    ).fetchall()
    
    # Add participations for all users to Demo Hotel
    for user in all_users:
        user_id = user[0]
        # Check if participation already exists
        existing_participation = connection.execute(
            sa.text("""
                SELECT id FROM participations 
                WHERE tenant_id = :tenant_id AND user_id = :user_id
            """),
            {'tenant_id': demo_tenant_id, 'user_id': user_id}
        ).fetchone()
        
        if not existing_participation:
            connection.execute(
                sa.text("""
                    INSERT INTO participations (tenant_id, user_id, role, created_at, updated_at)
                    VALUES (:tenant_id, :user_id, 'VIEWER', now(), now())
                """),
                {'tenant_id': demo_tenant_id, 'user_id': user_id}
            )
    
    # connection.commit() - handled by alembic transaction
    
    # Copy USALI categories to Demo Hotel (if not already copied)
    existing_categories = connection.execute(
        sa.text("""
            SELECT COUNT(*) FROM tenant_usali_categories 
            WHERE tenant_id = :tenant_id
        """),
        {'tenant_id': demo_tenant_id}
    ).scalar()
    
    if existing_categories == 0:
        # Copy categories from usali_categories to tenant_usali_categories
        connection.execute(
            sa.text("""
                INSERT INTO tenant_usali_categories (expense_name, category, cost_type, tenant_id, created_at, updated_at)
                SELECT expense_name, category, cost_type, :tenant_id, created_at, updated_at
                FROM usali_categories
            """),
            {'tenant_id': demo_tenant_id}
        )
        # connection.commit() - handled by alembic transaction
    
    # Define all available features
    features = [
        'operations_labor',
        'operations_utilities',
        'operations_procurement',
        'finance_pl',
        'finance_cashflow',
        'finance_forecast',
        'dashboard_operations',
        'dashboard_finance',
    ]
    
    # Insert features for Demo Hotel
    for feature in features:
        connection.execute(
            sa.text("""
                INSERT INTO tenant_features (tenant_id, feature_name, is_enabled, created_at, updated_at)
                VALUES (:tenant_id, :feature_name, true, now(), now())
                ON CONFLICT (tenant_id, feature_name) DO UPDATE
                SET is_enabled = true, updated_at = now()
            """),
            {'tenant_id': demo_tenant_id, 'feature_name': feature}
        )
    
    # connection.commit() - handled by alembic transaction


def downgrade() -> None:
    op.drop_index('ix_tenant_features_feature_name', table_name='tenant_features')
    op.drop_index('ix_tenant_features_tenant_id', table_name='tenant_features')
    op.drop_table('tenant_features')

