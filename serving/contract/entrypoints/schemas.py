from pydantic import BaseModel
from datetime import date
from decimal import Decimal
from typing import Optional
from serving.contract.dto.schemas import (
	ContractStatusEnum,
	ContractBillingFrequencyEnum,
	ContractFileTypeEnum,
	ContractFileSourceEnum,
)


class ContractResponse(BaseModel):
	id: int
	vendor: str
	tax_id: Optional[str] = None
	billing_frequency: ContractBillingFrequencyEnum
	billing_interval_months: Optional[int] = None
	amount: Decimal
	subscription_payment: Optional[Decimal] = None
	additional_payments: Optional[Decimal] = None
	contract_term: Optional[str] = None
	contract_description: Optional[str] = None
	department: Optional[str] = None
	tax_rate: Optional[Decimal] = None
	tax_treatment: Optional[str] = None
	payment_terms: Optional[str] = None
	contact_name: Optional[str] = None
	contact_email: Optional[str] = None
	vendor_address: Optional[str] = None
	status: ContractStatusEnum
	classification_confidence: Optional[Decimal] = None
	tenant_id: int
	created_by: Optional[int] = None
	updated_by: Optional[int] = None
	created_at: str
	updated_at: str
	contract_start_date: date
	contract_end_date: date

	class Config:
		from_attributes = True


class CreateContractRequest(BaseModel):
	vendor: str
	tax_id: Optional[str] = None
	billing_frequency: ContractBillingFrequencyEnum
	billing_interval_months: Optional[int] = None
	amount: Decimal
	subscription_payment: Optional[Decimal] = None
	additional_payments: Optional[Decimal] = None
	contract_term: Optional[str] = None
	contract_description: Optional[str] = None
	department: Optional[str] = None
	tax_rate: Optional[Decimal] = None
	tax_treatment: Optional[str] = None
	payment_terms: Optional[str] = None
	contact_name: Optional[str] = None
	contact_email: Optional[str] = None
	vendor_address: Optional[str] = None
	status: Optional[ContractStatusEnum] = ContractStatusEnum.PENDING_FOR_APPROVAL
	contract_start_date: date
	contract_end_date: date


class UpdateContractRequest(BaseModel):
	vendor: Optional[str] = None
	tax_id: Optional[str] = None
	billing_frequency: Optional[ContractBillingFrequencyEnum] = None
	billing_interval_months: Optional[int] = None
	amount: Optional[Decimal] = None
	subscription_payment: Optional[Decimal] = None
	additional_payments: Optional[Decimal] = None
	contract_term: Optional[str] = None
	contract_description: Optional[str] = None
	department: Optional[str] = None
	tax_rate: Optional[Decimal] = None
	tax_treatment: Optional[str] = None
	payment_terms: Optional[str] = None
	contact_name: Optional[str] = None
	contact_email: Optional[str] = None
	vendor_address: Optional[str] = None
	status: Optional[ContractStatusEnum] = None
	contract_start_date: Optional[date] = None
	contract_end_date: Optional[date] = None


class UploadContractResponse(BaseModel):
	success: bool
	message: str
	contract_id: int
	file_url: str


class ContractFileResponse(BaseModel):
	id: int
	contract_id: int
	file_url: str
	file_type: ContractFileTypeEnum
	source: ContractFileSourceEnum
	created_at: str

	class Config:
		from_attributes = True


class ContractHistoryResponse(BaseModel):
	id: int
	contract_id: int
	old_status: Optional[ContractStatusEnum] = None
	new_status: ContractStatusEnum
	user_id: Optional[int] = None
	user_name: Optional[str] = None
	comment: Optional[str] = None
	update_date: str

	class Config:
		from_attributes = True


class ContractInvoiceResponse(BaseModel):
	id: int
	contract_id: int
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


class ApproveRejectContractRequest(BaseModel):
	comment: Optional[str] = None

