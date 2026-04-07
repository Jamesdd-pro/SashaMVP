from pydantic import BaseModel
from datetime import date
from decimal import Decimal
from typing import Optional, List, Dict, Any
from serving.invoice.dto.schemas import (
	InvoiceStatusEnum,
	InvoiceFileTypeEnum,
	InvoiceFileSourceEnum,
	InvoiceEventTypeEnum,
)


class InvoiceFileResponse(BaseModel):
	id: int
	invoice_id: int
	file_url: str
	file_type: InvoiceFileTypeEnum
	source: InvoiceFileSourceEnum
	created_at: str

	class Config:
		from_attributes = True


class InvoiceResponse(BaseModel):
	id: int
	supplier_name: str
	invoice_date: date
	total_amount: Decimal
	vat_amount: Optional[Decimal] = None
	currency: str
	status: InvoiceStatusEnum
	usali_categories_summary: Optional[List[str]] = None
	classification_confidence: Optional[Decimal] = None
	ai_reasoning_summary: Optional[str] = None
	uploaded_by: Optional[int] = None
	tenant_id: int
	created_at: str
	updated_at: str
	files: List[InvoiceFileResponse] = []

	class Config:
		from_attributes = True


class UploadInvoiceResponse(BaseModel):
	success: bool
	message: str
	invoice_id: int
	file_url: str


class UpdateInvoiceRequest(BaseModel):
	supplier_name: str
	invoice_date: date
	total_amount: Decimal
	vat_amount: Optional[Decimal] = None
	currency: str = "EUR"


class UpdateInvoiceStatusRequest(BaseModel):
	status: str


class InvoiceEventResponse(BaseModel):
	id: int
	invoice_id: int
	event_type: InvoiceEventTypeEnum
	user_id: Optional[int] = None
	user_name: Optional[str] = None
	description: Optional[str] = None
	event_metadata: Optional[Dict[str, Any]] = None
	created_at: str

	class Config:
		from_attributes = True


class InvoiceLineResponse(BaseModel):
	id: int
	invoice_id: int
	description: str
	quantity: Decimal
	unit_price: Decimal
	total_amount: Decimal
	vat_rate: Optional[Decimal] = None
	referencia: Optional[str] = None
	discount: Optional[Decimal] = None
	usali_category: Optional[str] = None
	expense_account: Optional[str] = None
	department: Optional[str] = None
	tenant_usali_category_id: Optional[int] = None
	tenant_usali_category_name: Optional[str] = None  # Для удобства отображения
	tenant_usali_category_category: Optional[str] = None  # Для удобства отображения
	ai_confidence: Optional[Decimal] = None
	ai_reasoning: Optional[str] = None

	class Config:
		from_attributes = True


class CreateInvoiceLineRequest(BaseModel):
	description: str
	quantity: Decimal = Decimal("1")
	unit_price: Decimal
	total_amount: Optional[Decimal] = None
	vat_rate: Optional[Decimal] = None
	referencia: Optional[str] = None
	discount: Optional[Decimal] = None
	usali_category: Optional[str] = None
	expense_account: Optional[str] = None
	department: Optional[str] = None
	tenant_usali_category_id: Optional[int] = None
	ai_confidence: Optional[Decimal] = None
	ai_reasoning: Optional[str] = None


class UpdateInvoiceLineRequest(BaseModel):
	id: int
	description: str
	quantity: Decimal
	unit_price: Decimal
	total_amount: Optional[Decimal] = None
	vat_rate: Optional[Decimal] = None
	referencia: Optional[str] = None
	discount: Optional[Decimal] = None
	usali_category: Optional[str] = None
	expense_account: Optional[str] = None
	department: Optional[str] = None
	tenant_usali_category_id: Optional[int] = None
	ai_confidence: Optional[Decimal] = None
	ai_reasoning: Optional[str] = None


class InvoiceStatsResponse(BaseModel):
	total_invoices: int
	verified_invoices: int
	pending_review_invoices: int
	needing_attention_invoices: int


class AvailableMonthResponse(BaseModel):
	year: int
	month: int
	value: str  # Format: "YYYY-MM"
	label: str  # Format: "MonthName YYYY"


class InvoiceLinkedPurchaseOrderResponse(BaseModel):
	id: int
	purchase_order_id: int
	invoice_id: int
	match_percentage: Optional[Decimal] = None
	linked_date: str
	po_number: str
	order_date: date
	total_amount: Decimal
	currency: str
	status: str


class InvoiceLinkedContractResponse(BaseModel):
	id: int
	contract_id: int
	invoice_id: int
	match_percentage: Optional[Decimal] = None
	linked_date: str
	vendor: str
	amount: str
	billing_frequency: str
	status: str
	contract_start_date: date
	contract_end_date: date

