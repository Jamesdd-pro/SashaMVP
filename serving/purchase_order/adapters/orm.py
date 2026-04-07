from typing import TYPE_CHECKING
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import String, Date, Numeric, Text, ForeignKey, JSON, Enum as SQLEnum, UniqueConstraint, func, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from serving.purchase_order.adapters.base_orm import Base
from serving.base import Base as BaseModel
from serving.purchase_order.dto.schemas import PurchaseOrderStatusEnum

if TYPE_CHECKING:
	from serving.tenant.adapters.orm import Tenant
	from serving.purchase_order.adapters.orm import PurchaseOrder


class PurchaseOrder(Base):
	__tablename__ = "purchase_orders"
	__table_args__ = (
		UniqueConstraint('po_number', 'tenant_id', name='uq_purchase_orders_po_number_tenant_id'),
	)
	
	po_number: Mapped[str] = mapped_column(String(255), nullable=False)
	sn_number: Mapped[str | None] = mapped_column(String(255), nullable=True)
	order_date: Mapped[date] = mapped_column(Date, nullable=False)
	total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
	currency: Mapped[str] = mapped_column(String(3), server_default="EUR", nullable=True)
	items: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # JSON field for items list
	notes: Mapped[str | None] = mapped_column(Text, nullable=True)
	status: Mapped[PurchaseOrderStatusEnum] = mapped_column(
		SQLEnum(PurchaseOrderStatusEnum),
		server_default=PurchaseOrderStatusEnum.DRAFT.name,
		nullable=False,
	)
	tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), nullable=False)
	
	# Ship-to/Address information (stored directly, not linked to preset)
	ship_to_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
	ship_to_street_address: Mapped[str | None] = mapped_column(String(255), nullable=True)
	ship_to_city: Mapped[str | None] = mapped_column(String(100), nullable=True)
	ship_to_state: Mapped[str | None] = mapped_column(String(100), nullable=True)
	ship_to_postal_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
	ship_to_country: Mapped[str | None] = mapped_column(String(100), nullable=True)
	ship_to_contact_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
	ship_to_contact_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
	ship_to_department: Mapped[str | None] = mapped_column(String(100), nullable=True)
	
	category: Mapped[str | None] = mapped_column(String(100), nullable=True)
	
	created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	
	tenant: Mapped["Tenant"] = relationship(
		"Tenant",
		lazy="joined",
	)
	
	history: Mapped[list["PurchaseOrderHistory"]] = relationship(
		"PurchaseOrderHistory",
		back_populates="purchase_order",
		lazy="selectin",
	)
	
	files: Mapped[list["PurchaseOrderFile"]] = relationship(
		"PurchaseOrderFile",
		back_populates="purchase_order",
		lazy="selectin",
	)
	
	linked_invoices: Mapped[list["PurchaseOrderInvoice"]] = relationship(
		"PurchaseOrderInvoice",
		back_populates="purchase_order",
		lazy="selectin",
	)


class PurchaseOrderHistory(BaseModel):
	__tablename__ = "purchase_order_history"
	__abstract__ = False
	
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	purchase_order_id: Mapped[int] = mapped_column(ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
	old_status: Mapped[PurchaseOrderStatusEnum | None] = mapped_column(
		SQLEnum(PurchaseOrderStatusEnum),
		nullable=True,
	)
	new_status: Mapped[PurchaseOrderStatusEnum] = mapped_column(
		SQLEnum(PurchaseOrderStatusEnum),
		nullable=False,
	)
	user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	comment: Mapped[str | None] = mapped_column(Text, nullable=True)
	update_date: Mapped[datetime] = mapped_column(server_default=func.now(), nullable=False)
	
	purchase_order: Mapped["PurchaseOrder"] = relationship(
		"PurchaseOrder",
		back_populates="history",
	)


class AddressPreset(Base):
	__tablename__ = "address_presets"
	
	name: Mapped[str] = mapped_column(String(255), nullable=False)
	company_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
	street_address: Mapped[str | None] = mapped_column(String(255), nullable=True)
	city: Mapped[str | None] = mapped_column(String(100), nullable=True)
	state: Mapped[str | None] = mapped_column(String(100), nullable=True)
	postal_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
	country: Mapped[str | None] = mapped_column(String(100), nullable=True)
	contact_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
	contact_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
	department: Mapped[str | None] = mapped_column(String(100), nullable=True)
	tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), nullable=False)
	
	tenant: Mapped["Tenant"] = relationship(
		"Tenant",
		lazy="joined",
	)


class PurchaseOrderFile(BaseModel):
	__tablename__ = "purchase_order_files"
	
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	purchase_order_id: Mapped[int] = mapped_column(ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
	file_url: Mapped[str] = mapped_column(Text, nullable=False)
	file_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
	source: Mapped[str | None] = mapped_column(String(100), nullable=True)
	uploaded_date: Mapped[datetime] = mapped_column(server_default=func.now(), nullable=False)
	
	purchase_order: Mapped["PurchaseOrder"] = relationship(
		"PurchaseOrder",
		back_populates="files",
	)


class PurchaseOrderInvoice(BaseModel):
	__tablename__ = "purchase_order_invoices"
	
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	purchase_order_id: Mapped[int] = mapped_column(ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
	invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
	match_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
	linked_date: Mapped[datetime] = mapped_column(server_default=func.now(), nullable=False)
	
	purchase_order: Mapped["PurchaseOrder"] = relationship(
		"PurchaseOrder",
		back_populates="linked_invoices",
	)

