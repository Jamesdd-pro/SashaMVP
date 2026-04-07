from pydantic import BaseModel, ConfigDict
from datetime import date, datetime
from decimal import Decimal
from typing import Optional
import enum


class ContractStatusEnum(str, enum.Enum):
	NEW = "NEW"
	PROCESSING = "PROCESSING"
	PENDING_FOR_APPROVAL = "PENDING_FOR_APPROVAL"
	APPROVED = "APPROVED"
	REJECTED = "REJECTED"
	ACTIVE = "ACTIVE"
	EXPIRING_SOON = "EXPIRING_SOON"
	EXPIRED = "EXPIRED"


class ContractBillingFrequencyEnum(str, enum.Enum):
	MONTHLY = "MONTHLY"
	QUARTERLY = "QUARTERLY"
	HALF_YEARLY = "HALF_YEARLY"
	YEARLY = "YEARLY"
	ONE_TIME = "ONE_TIME"
	CUSTOM = "CUSTOM"


class ContractFileTypeEnum(str, enum.Enum):
	PDF = "PDF"
	IMAGE = "IMAGE"


class ContractFileSourceEnum(str, enum.Enum):
	MANUAL_UPLOAD = "MANUAL_UPLOAD"


class ContractDTO(BaseModel):
	id: int | None = None
	vendor: str
	tax_id: str | None = None
	billing_frequency: ContractBillingFrequencyEnum
	billing_interval_months: int | None = None
	amount: Decimal
	subscription_payment: Decimal | None = None
	additional_payments: Decimal | None = None
	contract_term: str | None = None
	contract_description: str | None = None
	department: str | None = None
	tax_rate: Decimal | None = None
	tax_treatment: str | None = None
	payment_terms: str | None = None
	contact_name: str | None = None
	contact_email: str | None = None
	vendor_address: str | None = None
	status: ContractStatusEnum = ContractStatusEnum.PENDING_FOR_APPROVAL
	classification_confidence: Decimal | None = None
	tenant_id: int
	created_by: int | None = None
	updated_by: int | None = None
	created_at: datetime | None = None
	updated_at: datetime | None = None
	contract_start_date: date
	contract_end_date: date

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class ContractFileDTO(BaseModel):
	id: int | None = None
	contract_id: int
	file_url: str
	file_type: ContractFileTypeEnum
	source: ContractFileSourceEnum
	ocr_text: str | None = None
	created_at: datetime | None = None
	updated_at: datetime | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class ContractHistoryDTO(BaseModel):
	id: int | None = None
	contract_id: int
	old_status: ContractStatusEnum | None = None
	new_status: ContractStatusEnum
	user_id: int | None = None
	comment: str | None = None
	update_date: datetime | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class ContractInvoiceDTO(BaseModel):
	id: int | None = None
	contract_id: int
	invoice_id: int
	match_percentage: Decimal | None = None
	linked_date: datetime | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)

