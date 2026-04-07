from pydantic import BaseModel, ConfigDict
from datetime import date, datetime
from decimal import Decimal
from typing import Optional, Any
import enum


class PurchaseOrderStatusEnum(str, enum.Enum):
	DRAFT = "DRAFT"
	PENDING_APPROVAL = "PENDING_APPROVAL"
	APPROVED = "APPROVED"
	REJECTED = "REJECTED"


class PurchaseOrderDTO(BaseModel):
	id: int | None = None
	po_number: str | None = None  # Optional - will be auto-generated if not provided
	sn_number: str | None = None
	order_date: date
	total_amount: Decimal
	currency: str = "EUR"
	items: dict[str, Any] | None = None  # JSON field for items
	notes: str | None = None
	status: PurchaseOrderStatusEnum = PurchaseOrderStatusEnum.DRAFT
	tenant_id: int
	
	# Ship-to/Address information (stored directly)
	ship_to_name: str | None = None
	ship_to_street_address: str | None = None
	ship_to_city: str | None = None
	ship_to_state: str | None = None
	ship_to_postal_code: str | None = None
	ship_to_country: str | None = None
	ship_to_contact_name: str | None = None
	ship_to_contact_phone: str | None = None
	ship_to_department: str | None = None
	
	category: str | None = None
	
	created_by: int | None = None
	created_at: datetime | None = None
	updated_at: datetime | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class PurchaseOrderHistoryDTO(BaseModel):
	id: int | None = None
	purchase_order_id: int
	old_status: PurchaseOrderStatusEnum | None = None
	new_status: PurchaseOrderStatusEnum
	user_id: int | None = None
	comment: str | None = None
	update_date: datetime | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class AddressPresetDTO(BaseModel):
	id: int | None = None
	name: str
	company_name: str | None = None
	street_address: str | None = None
	city: str | None = None
	state: str | None = None
	postal_code: str | None = None
	country: str | None = None
	contact_name: str | None = None
	contact_phone: str | None = None
	department: str | None = None
	tenant_id: int
	created_at: datetime | None = None
	updated_at: datetime | None = None

	model_config = ConfigDict(from_attributes=True)


class PurchaseOrderFileDTO(BaseModel):
	id: int | None = None
	purchase_order_id: int
	file_url: str
	file_type: str | None = None
	source: str | None = None
	uploaded_date: datetime | None = None

	model_config = ConfigDict(from_attributes=True)


class PurchaseOrderInvoiceDTO(BaseModel):
	id: int | None = None
	purchase_order_id: int
	invoice_id: int
	match_percentage: Decimal | None = None
	linked_date: datetime | None = None

	model_config = ConfigDict(from_attributes=True)

