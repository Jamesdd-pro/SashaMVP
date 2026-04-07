from datetime import timedelta

import polars as pl

from serving import utils
from serving.config import settings
from serving.compute.dto.schemas import USALIClassificationDTO, CostTypeEnum, AccountingEntryDTO, EntryTypeEnum, AccountingHistoricalDataDTO
from serving.compute.service_layer.uow import SqlAlchemyUoW
from serving.logging_setup import get_logger

logger = get_logger()


class USALIManager:
	def __init__(self) -> None:
		super().__init__()
		self.uow = SqlAlchemyUoW()

	async def load_usali_classification(self) -> None:
		data_ms_classification_df = pl.read_excel(
			"data_ms.xlsx",
			sheet_id=4,
		)
		data_ms_classification_df = data_ms_classification_df.drop_nulls(
			subset=["Fixed Costs", "Category", "fixed/Variable"]
		)
		data_ms_classification_df = data_ms_classification_df.rename(
			{
				"Fixed Costs": "expense_name",
				"Category": "category",
				"fixed/Variable": "cost_type",
			}
		)
		data_ms_classification_df = data_ms_classification_df.filter(
			~pl.col("expense_name")
			.str.to_lowercase()
			.is_in(["fixed costs", "variable costs"])
		)
		data_ms_classification_df = data_ms_classification_df.with_columns([
			pl.col("expense_name").str.strip_chars().alias("expense_name"),
			pl.col("category").str.strip_chars().alias("category"),
			pl.col("cost_type").str.strip_chars().alias("cost_type")
		])
		async with self.uow:
			for row in data_ms_classification_df.iter_rows(named=True):
				usali_classification_dto = USALIClassificationDTO(
					expense_name=row["expense_name"],
					category=row["category"],
					cost_type=CostTypeEnum(row["cost_type"].lower()),
				)
				await self.uow.usali_categories.add(usali_classification_dto)
			await self.uow.commit()

	async def load_accounting_entries(self, year: int | None = None) -> None:
		data_ms_entries_df = pl.read_excel(
			"data_ms.xlsx",
			sheet_id=2 if not year else 5,
		)

		data_ms_entries_df = data_ms_entries_df.rename({
			"Data": "date",
			"Débito": "debit",
			"Crédito": "credit",
			"EPM Account": "account_id",
			"EPM Account Name": "account_name",
			"Category USALI": "usali_category",
			"Fixed or variable?": "cost_type",
		})
		data_ms_entries_df = data_ms_entries_df.drop_nulls(subset=["date"])
		if data_ms_entries_df.schema["date"] == pl.Utf8:
			data_ms_entries_df = data_ms_entries_df.with_columns(
				pl.col("date")
				.str.strptime(pl.Date, format="%m/%d/%y", strict=False)
				.alias("date")
			)
		elif data_ms_entries_df.schema["date"] == pl.Datetime or data_ms_entries_df.schema["date"] == pl.Date:
			# уже норм, оставляем как есть
			pass
		else:
			# fallback: принудительно приводим всё к дате
			data_ms_entries_df = data_ms_entries_df.with_columns(
				pl.col("date").cast(pl.Date).alias("date")
			)
		debit_df = (
			data_ms_entries_df.filter(pl.col("debit").is_not_null())
			.select([
				pl.col("date"),
				pl.lit("debit").alias("entry_type"),
				pl.col("debit").alias("amount"),
				pl.col("account_id"),
				pl.col("account_name"),
				pl.col("usali_category"),
				pl.col("cost_type"),
			])
		)

		credit_df = (
			data_ms_entries_df.filter(pl.col("credit").is_not_null())
			.select([
				pl.col("date"),
				pl.lit("credit").alias("entry_type"),
				pl.col("credit").alias("amount"),
				pl.col("account_id"),
				pl.col("account_name"),
				pl.col("usali_category"),
				pl.col("cost_type"),
			])
		)
		data_ms_entries_df = pl.concat([debit_df, credit_df])
		data_ms_entries_df = data_ms_entries_df.with_columns([
			pl.col("amount").cast(pl.Float64),
			pl.col("entry_type").str.to_lowercase(),
			pl.col("account_name").str.strip_chars(),
		])

		records = data_ms_entries_df.to_dicts()

		async with self.uow:
			for row in records:
				# ищем классификацию по имени счёта
				expense_name = (
					row["account_name"]
					if row["account_name"] not in [None, "", "#N/A"]
					else "Unrecognized"
				)
				usali_classification_dto = await self.uow.usali_categories.get_by_expense_name(
					expense_name
				)
				if not usali_classification_dto:
					new_classification_dto = USALIClassificationDTO(
						expense_name=expense_name,
						category=row["usali_category"] or "Uncategorized",
						cost_type=CostTypeEnum(row["cost_type"]) if row["cost_type"] in ["fixed", "variable"] else CostTypeEnum.FIXED,
					)
					usali_classification_dto = await self.uow.usali_categories.add(new_classification_dto)
					await self.uow.commit()  # коммитим, чтобы получить id
				dto = AccountingEntryDTO(
					date=row["date"],
					entry_type=EntryTypeEnum(row["entry_type"]),
					amount=row["amount"],
					account_id=row["account_id"] if row["account_id"] not in ["#N/A", None] else 0,
					usali_classification_id=usali_classification_dto.id if usali_classification_dto else None,
				)

				await self.uow.accounting_entries.add(dto)

				await self.uow.commit()

	async def load_accounting_historical_data(self) -> None:
		accounting_historical_data_df = pl.read_excel(
			"data_ms.xlsx",
			sheet_id=3,
		)
		accounting_historical_data_df = accounting_historical_data_df.rename({
			"Month": "month",
			"Year": "year",
			"Period": "period",
			"Scenario": "scenario",
			"Entity": "entity",
			"Currency": "currency_code",
			"EPM Account Crossing": "account_crossing",
			"Base Amount": "amount",
			"EPM Account": "account_id",
			"EPM Account Name": "account_name",
		})
		# accounting_historical_data_df = accounting_historical_data_df.drop_nulls(
		# 	subset=["account_id", "account_name", "amount"]
		# )
		accounting_historical_data_df = accounting_historical_data_df.with_columns([
			pl.col("month").cast(pl.Int64),
			pl.col("year").cast(pl.Int64),
			pl.col("amount").cast(pl.Float64),
			pl.datetime(
				accounting_historical_data_df["year"],
				accounting_historical_data_df["month"],
				1
			).alias("period_date"),
			pl.col("account_name").str.strip_chars(),
		])
		records = accounting_historical_data_df.select([
			"month", "year", "period", "scenario", "entity", "currency_code",
			"account_crossing", "amount", "account_id", "account_name", "period_date"
		]).to_dicts()
		async with self.uow:
			for row in records:
				accounting_historical_data_dto = AccountingHistoricalDataDTO(
					month=row["month"],
					year=row["year"],
					period=row["period"],
					scenario=row["scenario"],
					entity=row["entity"],
					currency_code=row["currency_code"],
					account_crossing=row["account_crossing"],
					amount=row["amount"],
					account_id=row["account_id"],
					account_name=row["account_name"] if row["account_name"] else "Uncategorized",
					period_date=row["period_date"],
				)
				await self.uow.accounting_historical_data.add(accounting_historical_data_dto)
			await self.uow.commit()
