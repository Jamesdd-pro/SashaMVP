from typing import TYPE_CHECKING
from datetime import date
from decimal import Decimal

from sqlalchemy import String, Date, Numeric, Text, ForeignKey, Enum as SQLEnum, JSON, Integer
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from serving.invoice.adapters.base_orm import Base
from serving.invoice.dto.schemas import (
	InvoiceStatusEnum,
	InvoiceFileTypeEnum,
	InvoiceFileSourceEnum,
	InvoiceEventTypeEnum,
)

if TYPE_CHECKING:
	from serving.invoice.adapters.orm import InvoiceFile, InvoiceEvent, InvoiceLine


class Invoice(Base):
	__tablename__ = "invoices"
	
	supplier_name: Mapped[str] = mapped_column(String(255), nullable=False)
	invoice_date: Mapped[date] = mapped_column(Date, nullable=False)
	total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
	vat_amount: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
	currency: Mapped[str] = mapped_column(String(3), server_default="EUR", nullable=True)
	status: Mapped[InvoiceStatusEnum] = mapped_column(
		SQLEnum(InvoiceStatusEnum),
		server_default="REVIEW",
		nullable=False,
	)
	usali_categories_summary: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
	classification_confidence: Mapped[Decimal | None] = mapped_column(Numeric(3, 2), nullable=True)
	ai_reasoning_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
	processing_attempts: Mapped[int] = mapped_column(Integer, server_default="0", nullable=False)  # Number of processing attempts
	uploaded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), nullable=False)
	
	files: Mapped[list["InvoiceFile"]] = relationship(
		"InvoiceFile",
		back_populates="invoice",
		cascade="all, delete-orphan",
	)
	
	events: Mapped[list["InvoiceEvent"]] = relationship(
		"InvoiceEvent",
		back_populates="invoice",
		cascade="all, delete-orphan",
	)
	
	lines: Mapped[list["InvoiceLine"]] = relationship(
		"InvoiceLine",
		back_populates="invoice",
		cascade="all, delete-orphan",
	)


class InvoiceFile(Base):
	__tablename__ = "invoice_files"
	
	invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
	file_url: Mapped[str] = mapped_column(Text, nullable=False)
	file_type: Mapped[InvoiceFileTypeEnum] = mapped_column(
		SQLEnum(InvoiceFileTypeEnum),
		nullable=False,
	)
	source: Mapped[InvoiceFileSourceEnum] = mapped_column(
		SQLEnum(InvoiceFileSourceEnum),
		nullable=False,
	)
	ocr_text: Mapped[str | None] = mapped_column(Text, nullable=True)
	
	invoice: Mapped["Invoice"] = relationship(
		"Invoice",
		back_populates="files",
	)


class InvoiceEvent(Base):
	__tablename__ = "invoice_events"
	
	invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
	event_type: Mapped[InvoiceEventTypeEnum] = mapped_column(
		SQLEnum(InvoiceEventTypeEnum),
		nullable=False,
	)
	user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
	description: Mapped[str | None] = mapped_column(Text, nullable=True)
	event_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)
	
	invoice: Mapped["Invoice"] = relationship(
		"Invoice",
		back_populates="events",
	)


class InvoiceLine(Base):
	__tablename__ = "invoice_lines"
	
	invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
	description: Mapped[str] = mapped_column(String(2000), nullable=False)
	quantity: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, server_default="1")
	unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
	total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
	vat_rate: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
	
	# Дополнительные поля
	referencia: Mapped[str | None] = mapped_column(String(255), nullable=True)  # Артикул/SKU товара
	discount: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)  # Скидка в процентах
	
	# Аналитические признаки
	usali_category: Mapped[str | None] = mapped_column(String(255), nullable=True)
	expense_account: Mapped[str | None] = mapped_column(String(255), nullable=True)
	department: Mapped[str | None] = mapped_column(String(255), nullable=True)
	tenant_usali_category_id: Mapped[int | None] = mapped_column(
		ForeignKey("tenant_usali_categories.id"), nullable=True
	)
	
	# AI классификация
	ai_confidence: Mapped[Decimal | None] = mapped_column(Numeric(10, 4), nullable=True)
	ai_reasoning: Mapped[str | None] = mapped_column(Text, nullable=True)
	
	invoice: Mapped["Invoice"] = relationship(
		"Invoice",
		back_populates="lines",
	)
	
	if TYPE_CHECKING:
		from serving.compute.adapters.orm import TenantUSALICategory
	
	tenant_usali_category: Mapped["TenantUSALICategory | None"] = relationship(
		"TenantUSALICategory",
		lazy="joined",
	)

