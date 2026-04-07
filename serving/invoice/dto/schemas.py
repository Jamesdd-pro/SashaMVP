from pydantic import BaseModel, ConfigDict
from datetime import date
from decimal import Decimal
from typing import Optional
import enum


class InvoiceStatusEnum(str, enum.Enum):
	NEW = "NEW"  # Just uploaded, waiting for worker to pick up
	PROCESSING = "PROCESSING"  # Being processed by invoice worker (locked)
	REVIEW = "REVIEW"  # Successfully processed, awaiting human review
	APPROVED = "APPROVED"
	REJECTED = "REJECTED"
	PAID = "PAID"
	FAILED = "FAILED"  # Processing failed after max retries - requires manual input


class InvoiceFileTypeEnum(str, enum.Enum):
	PDF = "PDF"
	IMAGE = "IMAGE"
	EMAIL = "EMAIL"


class InvoiceFileSourceEnum(str, enum.Enum):
	EMAIL = "EMAIL"
	CAMERA_UPLOAD = "CAMERA_UPLOAD"
	MANUAL_UPLOAD = "MANUAL_UPLOAD"


class InvoiceDTO(BaseModel):
	id: int | None = None
	supplier_name: str
	invoice_date: date
	total_amount: Decimal
	vat_amount: Decimal | None = None
	currency: str = "EUR"
	status: InvoiceStatusEnum = InvoiceStatusEnum.REVIEW
	usali_categories_summary: list[str] | None = None
	classification_confidence: Decimal | None = None
	ai_reasoning_summary: str | None = None
	uploaded_by: int | None = None
	tenant_id: int
	processing_attempts: int = 0

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class InvoiceFileDTO(BaseModel):
	id: int | None = None
	invoice_id: int
	file_url: str
	file_type: InvoiceFileTypeEnum
	source: InvoiceFileSourceEnum
	ocr_text: str | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class InvoiceEventTypeEnum(str, enum.Enum):
	UPLOADED = "UPLOADED"
	UPDATED = "UPDATED"
	VERIFIED = "VERIFIED"
	REJECTED = "REJECTED"
	PAID = "PAID"
	STATUS_CHANGED = "STATUS_CHANGED"


class InvoiceEventDTO(BaseModel):
	id: int | None = None
	invoice_id: int
	event_type: InvoiceEventTypeEnum
	user_id: int | None = None
	description: str | None = None
	event_metadata: dict | None = None
	created_at: str | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class InvoiceLineDTO(BaseModel):
	id: int | None = None
	invoice_id: int
	description: str
	quantity: Decimal = Decimal("1")
	unit_price: Decimal
	total_amount: Decimal
	vat_rate: Decimal | None = None
	referencia: str | None = None  # Артикул/SKU товара
	discount: Decimal | None = None  # Скидка в процентах
	usali_category: str | None = None
	expense_account: str | None = None
	department: str | None = None
	tenant_usali_category_id: int | None = None
	ai_confidence: Decimal | None = None
	ai_reasoning: str | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)

