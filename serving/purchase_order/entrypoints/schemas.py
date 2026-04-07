from pydantic import BaseModel
from datetime import date, datetime
from decimal import Decimal
from typing import Optional, Dict, Any, List
from serving.purchase_order.dto.schemas import PurchaseOrderStatusEnum


class PurchaseOrderResponse(BaseModel):
	id: int
	po_number: str
	sn_number: Optional[str] = None
	order_date: date
	total_amount: Decimal
	currency: str
	items: Optional[Dict[str, Any]] = None
	notes: Optional[str] = None
	status: PurchaseOrderStatusEnum
	tenant_id: int
	
	# Ship-to/Address information (stored directly)
	ship_to_name: Optional[str] = None
	ship_to_street_address: Optional[str] = None
	ship_to_city: Optional[str] = None
	ship_to_state: Optional[str] = None
	ship_to_postal_code: Optional[str] = None
	ship_to_country: Optional[str] = None
	ship_to_contact_name: Optional[str] = None
	ship_to_contact_phone: Optional[str] = None
	ship_to_department: Optional[str] = None
	
	category: Optional[str] = None
	
	created_by: Optional[int] = None
	created_at: str
	updated_at: str

	class Config:
		from_attributes = True


class CreatePurchaseOrderRequest(BaseModel):
	po_number: Optional[str] = None  # Optional - will be auto-generated if not provided
	sn_number: Optional[str] = None
	order_date: date
	total_amount: Decimal
	currency: str = "EUR"
	items: Optional[Dict[str, Any]] = None
	notes: Optional[str] = None
	status: Optional[PurchaseOrderStatusEnum] = PurchaseOrderStatusEnum.DRAFT
	
	# Ship-to/Address information (stored directly)
	ship_to_name: Optional[str] = None
	ship_to_street_address: Optional[str] = None
	ship_to_city: Optional[str] = None
	ship_to_state: Optional[str] = None
	ship_to_postal_code: Optional[str] = None
	ship_to_country: Optional[str] = None
	ship_to_contact_name: Optional[str] = None
	ship_to_contact_phone: Optional[str] = None
	ship_to_department: Optional[str] = None
	
	category: Optional[str] = None


class UpdatePurchaseOrderRequest(BaseModel):
	po_number: Optional[str] = None
	sn_number: Optional[str] = None
	order_date: Optional[date] = None
	total_amount: Optional[Decimal] = None
	currency: Optional[str] = None
	items: Optional[Dict[str, Any]] = None
	notes: Optional[str] = None
	status: Optional[PurchaseOrderStatusEnum] = None
	
	# Ship-to/Address information (stored directly)
	ship_to_name: Optional[str] = None
	ship_to_street_address: Optional[str] = None
	ship_to_city: Optional[str] = None
	ship_to_state: Optional[str] = None
	ship_to_postal_code: Optional[str] = None
	ship_to_country: Optional[str] = None
	ship_to_contact_name: Optional[str] = None
	ship_to_contact_phone: Optional[str] = None
	ship_to_department: Optional[str] = None
	
	category: Optional[str] = None
	comment: Optional[str] = None  # Optional comment for status change


class PurchaseOrderHistoryResponse(BaseModel):
	id: int
	purchase_order_id: int
	old_status: Optional[PurchaseOrderStatusEnum] = None
	new_status: PurchaseOrderStatusEnum
	user_id: Optional[int] = None
	user_name: Optional[str] = None
	comment: Optional[str] = None
	update_date: str

	class Config:
		from_attributes = True


class AddressPresetResponse(BaseModel):
	id: int
	name: str
	company_name: Optional[str] = None
	street_address: Optional[str] = None
	city: Optional[str] = None
	state: Optional[str] = None
	postal_code: Optional[str] = None
	country: Optional[str] = None
	contact_name: Optional[str] = None
	contact_phone: Optional[str] = None
	department: Optional[str] = None
	tenant_id: int
	created_at: str
	updated_at: str

	class Config:
		from_attributes = True


class CreateAddressPresetRequest(BaseModel):
	name: str
	company_name: Optional[str] = None
	street_address: Optional[str] = None
	city: Optional[str] = None
	state: Optional[str] = None
	postal_code: Optional[str] = None
	country: Optional[str] = None
	contact_name: Optional[str] = None
	contact_phone: Optional[str] = None
	department: Optional[str] = None


class UpdateAddressPresetRequest(BaseModel):
	name: Optional[str] = None
	company_name: Optional[str] = None
	street_address: Optional[str] = None
	city: Optional[str] = None
	state: Optional[str] = None
	postal_code: Optional[str] = None
	country: Optional[str] = None
	contact_name: Optional[str] = None
	contact_phone: Optional[str] = None
	department: Optional[str] = None


class ApproveRejectPurchaseOrderRequest(BaseModel):
	comment: Optional[str] = None


class PurchaseOrderFileResponse(BaseModel):
	id: int
	purchase_order_id: int
	file_url: str
	file_type: Optional[str] = None
	source: Optional[str] = None
	uploaded_date: str

	class Config:
		from_attributes = True


class PurchaseOrderInvoiceResponse(BaseModel):
	id: int
	purchase_order_id: int
	invoice_id: int
	match_percentage: Optional[Decimal] = None
	linked_date: str
	invoice_number: Optional[str] = None
	invoice_date: Optional[str] = None
	invoice_amount: Optional[Decimal] = None
	invoice_status: Optional[str] = None
	invoice_currency: Optional[str] = None
	supplier_name: Optional[str] = None

	class Config:
		from_attributes = True


class LinkInvoiceRequest(BaseModel):
	invoice_id: int
	match_percentage: Optional[Decimal] = None



