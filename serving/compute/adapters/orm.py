from sqlalchemy import String, Integer, Boolean, Numeric, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from serving.compute.dto import CostTypeEnum, EntryTypeEnum
from serving.base import uniq_str_an
from serving.compute.adapters.base_orm import Base
from datetime import datetime


class USALICategory(Base):
	__tablename__ = "usali_categories"

	expense_name: Mapped[uniq_str_an]
	category: Mapped[str] = mapped_column(String, nullable=False)
	cost_type: Mapped[CostTypeEnum] = mapped_column(
		default=CostTypeEnum.FIXED,
		server_default="'FIXED'",
	)


class TenantUSALICategory(Base):
	__tablename__ = "tenant_usali_categories"

	expense_name: Mapped[uniq_str_an]
	category: Mapped[str] = mapped_column(String, nullable=False)
	cost_type: Mapped[CostTypeEnum] = mapped_column(
		default=CostTypeEnum.FIXED,
		server_default="'FIXED'",
	)
	tenant_id: Mapped[int] = mapped_column(ForeignKey("tenants.id"), nullable=False)


class AccountingEntry(Base):
	__tablename__ = "accounting_entries"

	date: Mapped[datetime] = mapped_column(nullable=False)
	entry_type: Mapped[EntryTypeEnum] = mapped_column(nullable=False)
	amount: Mapped[float] = mapped_column(Numeric(18, 2), nullable=False)
	account_id: Mapped[int] = mapped_column(Integer, nullable=False)
	usali_classification_id: Mapped[int] = mapped_column(
		ForeignKey("usali_categories.id"), nullable=True
	)
	usali_classification: Mapped["USALICategory"] = relationship(lazy="joined")
	tenant_usali_category_id: Mapped[int | None] = mapped_column(
		ForeignKey("tenant_usali_categories.id"), nullable=True
	)
	tenant_usali_category: Mapped["TenantUSALICategory | None"] = relationship(lazy="joined")


class AccountingHistoricalData(Base):
	__tablename__ = "accounting_historical_data"

	year: Mapped[int] = mapped_column(Integer, nullable=False)
	month: Mapped[int] = mapped_column(Integer, nullable=False)
	period: Mapped[int] = mapped_column(Integer, nullable=False)
	scenario: Mapped[str] = mapped_column(String(10), nullable=False)
	entity: Mapped[str] = mapped_column(String(20), nullable=False)
	currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
	account_crossing: Mapped[str] = mapped_column(String(50), nullable=False)
	amount: Mapped[float] = mapped_column(Numeric(18, 2), nullable=False)
	account_id: Mapped[int] = mapped_column(Integer, nullable=False)
	account_name: Mapped[str] = mapped_column(String(100), nullable=False) # account_name == expense_name
	period_date: Mapped[datetime] # поле для удобной агрегации по периоду
