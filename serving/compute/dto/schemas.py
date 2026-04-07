from pydantic import BaseModel, ConfigDict
import enum
from datetime import datetime


class CostTypeEnum(str, enum.Enum):
	FIXED = "fixed"
	VARIABLE = "variable"


class EntryTypeEnum(str, enum.Enum):
	DEBIT = "debit"
	CREDIT = "credit"


class USALIClassificationDTO(BaseModel):
	id: int | None = None
	expense_name: str
	category: str
	cost_type: CostTypeEnum
	tenant_id: int | None = None  # None для глобальных категорий, int для tenant категорий

	model_config = ConfigDict(
		from_attributes=True,
		use_enum_values=True,
	)


class AccountingEntryDTO(BaseModel):
	id: int | None = None
	date: datetime
	entry_type: EntryTypeEnum
	amount: float
	account_id: int
	usali_classification_id: int | None = None

	model_config = ConfigDict(
		from_attributes=True,
		use_enum_values=True,
	)


class AccountingHistoricalDataDTO(BaseModel):
	id: int | None = None
	year: int
	month: int
	period: int
	scenario: str
	entity: str
	currency_code: str
	account_crossing: str
	amount: float
	account_id: int
	account_name: str
	period_date: datetime
