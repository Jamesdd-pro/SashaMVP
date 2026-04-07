from typing import TYPE_CHECKING
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import String, Date, Numeric, Text, ForeignKey, Enum as SQLEnum, DateTime, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from serving.contract.adapters.base_orm import Base
from serving.base import Base as BaseModel
from serving.contract.dto.schemas import (
	ContractStatusEnum,
	ContractBillingFrequencyEnum,
	ContractFileTypeEnum,
	ContractFileSourceEnum,
)

if TYPE_CHECKING:
	from serving.tenant.adapters.orm import Tenant


class Contract(Base):
	__tablename__ = "contracts"
	
	vendor: Mapped[str] = mapped_column(String(255), nullable=False)
	tax_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
	billing_frequency: Mapped[ContractBillingFrequencyEnum] = mapped_column(
		SQLEnum(ContractBillingFrequencyEnum),
		nullable=False,
	)
	billing_interval_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
	amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
	subscription_payment: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
	additional_payments: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
	contract_term: Mapped[str | None] = mapped_column(String(255), nullable=True)
	contract_description: Mapped[str | None] = mapped_column(Text, nullable=True)
	department: Mapped[str | None] = mapped_column(String(100), nullable=True)
	tax_rate: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
	tax_treatment: Mapped[str | None] = mapped_column(String(100), nullable=True)
	payment_terms: Mapped[str | None] = mapped_column(String(255), nullable=True)
	contact_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
	contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
	vendor_address: Mapped[str | None] = mapped_column(Text, nullable=True)
	status: Mapped[ContractStatusEnum] = mapped_column(
		SQLEnum(ContractStatusEnum),
		server_default=ContractStatusEnum.PENDING_FOR_APPROVAL.name,
		nullable=False,
	)
	classification_confidence: Mapped[Decimal | None] = mapped_column(Numeric(3, 2), nullable=True)
	tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), nullable=False)
	created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	contract_start_date: Mapped[date] = mapped_column(Date, nullable=False)
	contract_end_date: Mapped[date] = mapped_column(Date, nullable=False)
	
	tenant: Mapped["Tenant"] = relationship(
		"Tenant",
		lazy="joined",
	)
	
	files: Mapped[list["ContractFile"]] = relationship(
		"ContractFile",
		back_populates="contract",
		cascade="all, delete-orphan",
	)
	
	history: Mapped[list["ContractHistory"]] = relationship(
		"ContractHistory",
		back_populates="contract",
		cascade="all, delete-orphan",
		lazy="selectin",
	)

	linked_invoices: Mapped[list["ContractInvoice"]] = relationship(
		"ContractInvoice",
		back_populates="contract",
		lazy="selectin",
	)


class ContractFile(Base):
	__tablename__ = "contract_files"
	
	contract_id: Mapped[int] = mapped_column(ForeignKey("contracts.id", ondelete="CASCADE"), nullable=False)
	file_url: Mapped[str] = mapped_column(Text, nullable=False)
	file_type: Mapped[ContractFileTypeEnum] = mapped_column(
		SQLEnum(ContractFileTypeEnum),
		nullable=False,
	)
	source: Mapped[ContractFileSourceEnum] = mapped_column(
		SQLEnum(ContractFileSourceEnum),
		nullable=False,
	)
	ocr_text: Mapped[str | None] = mapped_column(Text, nullable=True)
	
	contract: Mapped["Contract"] = relationship(
		"Contract",
		back_populates="files",
	)


class ContractHistory(BaseModel):
	__tablename__ = "contract_history"
	__abstract__ = False
	
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	contract_id: Mapped[int] = mapped_column(ForeignKey("contracts.id", ondelete="CASCADE"), nullable=False)
	old_status: Mapped[ContractStatusEnum | None] = mapped_column(
		SQLEnum(ContractStatusEnum),
		nullable=True,
	)
	new_status: Mapped[ContractStatusEnum] = mapped_column(
		SQLEnum(ContractStatusEnum),
		nullable=False,
	)
	user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	comment: Mapped[str | None] = mapped_column(Text, nullable=True)
	update_date: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
	
	contract: Mapped["Contract"] = relationship(
		"Contract",
		back_populates="history",
	)


class ContractInvoice(BaseModel):
	__tablename__ = "contract_invoices"
	__abstract__ = False
	
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	contract_id: Mapped[int] = mapped_column(ForeignKey("contracts.id", ondelete="CASCADE"), nullable=False)
	invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
	match_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
	linked_date: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
	
	contract: Mapped["Contract"] = relationship(
		"Contract",
		back_populates="linked_invoices",
	)

