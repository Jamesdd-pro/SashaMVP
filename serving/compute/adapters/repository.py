import abc

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from serving.compute.adapters import orm
from serving.compute.adapters.orm import USALICategory, TenantUSALICategory, AccountingEntry, AccountingHistoricalData
from serving.compute.dto.schemas import USALIClassificationDTO, AccountingEntryDTO, AccountingHistoricalDataDTO


class USALICategoryAbstractRepository(abc.ABC):
	async def add(self, usali_category: USALIClassificationDTO, tenant_id: int | None = None) -> None:
		await self._add(usali_category, tenant_id)

	async def get_all(self, tenant_id: int | None = None) -> list[USALIClassificationDTO]:
		return await self._get_all(tenant_id)

	async def get_by_id(self, category_id: int, tenant_id: int | None = None) -> USALIClassificationDTO | None:
		return await self._get_by_id(category_id, tenant_id)

	async def get_by_expense_name(self, expense_name: str, tenant_id: int | None = None) -> USALIClassificationDTO | None:
		return await self._get_by_expense_name(expense_name, tenant_id)

	async def get_by_category(self, category: str, tenant_id: int | None = None) -> list[USALIClassificationDTO]:
		return await self._get_by_category(category, tenant_id)

	async def get_unique_categories(self, tenant_id: int | None = None) -> list[str]:
		return await self._get_unique_categories(tenant_id)

	async def update(self, usali_category: USALIClassificationDTO, tenant_id: int | None = None) -> USALIClassificationDTO:
		return await self._update(usali_category, tenant_id)

	async def update_category_name(self, old_category: str, new_category: str, tenant_id: int | None = None) -> None:
		return await self._update_category_name(old_category, new_category, tenant_id)

	async def delete(self, category_id: int, tenant_id: int | None = None) -> None:
		return await self._delete(category_id, tenant_id)

	async def delete_category(self, category: str, tenant_id: int | None = None) -> None:
		return await self._delete_category(category, tenant_id)

	@abc.abstractmethod
	async def _add(self, usali_category: USALIClassificationDTO, tenant_id: int | None = None) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_all(self, tenant_id: int | None = None) -> list[USALIClassificationDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_id(self, category_id: int, tenant_id: int | None = None) -> USALIClassificationDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_expense_name(self, expense_name: str, tenant_id: int | None = None) -> USALIClassificationDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_category(self, category: str, tenant_id: int | None = None) -> list[USALIClassificationDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_unique_categories(self, tenant_id: int | None = None) -> list[str]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, usali_category: USALIClassificationDTO, tenant_id: int | None = None) -> USALIClassificationDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update_category_name(self, old_category: str, new_category: str, tenant_id: int | None = None) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, category_id: int, tenant_id: int | None = None) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete_category(self, category: str, tenant_id: int | None = None) -> None:
		raise NotImplementedError


class USALICategorySqlAlchemyRepository(USALICategoryAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, usali_category: USALIClassificationDTO, tenant_id: int | None = None) -> None:
		if tenant_id is not None:
			# Добавляем в tenant_usali_categories
			category_data = usali_category.model_dump(exclude={'id', 'tenant_id'})
			category_data['tenant_id'] = tenant_id
			self.session.add(TenantUSALICategory(**category_data))
		else:
			# Добавляем в глобальные usali_categories
			category_data = usali_category.model_dump(exclude={'id', 'tenant_id'})
			self.session.add(USALICategory(**category_data))

	async def _get_all(self, tenant_id: int | None = None) -> list[USALIClassificationDTO]:
		if tenant_id is not None:
			result = await self.session.execute(
				select(TenantUSALICategory)
				.where(TenantUSALICategory.tenant_id == tenant_id)
				.order_by(TenantUSALICategory.category, TenantUSALICategory.expense_name)
			)
			objs = result.scalars().all()
			return [USALIClassificationDTO.model_validate(obj) for obj in objs]
		else:
			result = await self.session.execute(select(USALICategory).order_by(USALICategory.category, USALICategory.expense_name))
			objs = result.scalars().all()
			return [USALIClassificationDTO.model_validate(obj) for obj in objs]

	async def _get_by_id(self, category_id: int, tenant_id: int | None = None) -> USALIClassificationDTO | None:
		if tenant_id is not None:
			result = await self.session.execute(
				select(TenantUSALICategory)
				.where(TenantUSALICategory.id == category_id, TenantUSALICategory.tenant_id == tenant_id)
			)
		else:
			result = await self.session.execute(
				select(USALICategory).where(USALICategory.id == category_id)
			)
		obj = result.scalar_one_or_none()
		if obj is None:
			return None
		return USALIClassificationDTO.model_validate(obj)

	async def _get_by_expense_name(self, expense_name: str, tenant_id: int | None = None) -> USALIClassificationDTO | None:
		if not expense_name or expense_name.strip().lower() in ["#n/a", "n/a", "none"]:
			return None
		if tenant_id is not None:
			classification = await self.session.execute(
				select(TenantUSALICategory)
				.where(
					TenantUSALICategory.expense_name.ilike(expense_name),
					TenantUSALICategory.tenant_id == tenant_id
				)
			)
		else:
			classification = await self.session.execute(
				select(USALICategory)
				.where(USALICategory.expense_name.ilike(expense_name))
			)
		obj = classification.scalar_one_or_none()
		if obj is None:
			print(f"USALICategory not found: {expense_name}")
			return None
		return USALIClassificationDTO.model_validate(obj)

	async def _get_by_category(self, category: str, tenant_id: int | None = None) -> list[USALIClassificationDTO]:
		if tenant_id is not None:
			result = await self.session.execute(
				select(TenantUSALICategory)
				.where(
					TenantUSALICategory.category == category,
					TenantUSALICategory.tenant_id == tenant_id
				)
				.order_by(TenantUSALICategory.expense_name)
			)
		else:
			result = await self.session.execute(
				select(USALICategory)
				.where(USALICategory.category == category)
				.order_by(USALICategory.expense_name)
			)
		objs = result.scalars().all()
		return [USALIClassificationDTO.model_validate(obj) for obj in objs]

	async def _get_unique_categories(self, tenant_id: int | None = None) -> list[str]:
		if tenant_id is not None:
			result = await self.session.execute(
				select(TenantUSALICategory.category)
				.where(TenantUSALICategory.tenant_id == tenant_id)
				.distinct()
				.order_by(TenantUSALICategory.category)
			)
		else:
			result = await self.session.execute(
				select(USALICategory.category).distinct().order_by(USALICategory.category)
			)
		return [row[0] for row in result.all()]

	async def _update(self, usali_category: USALIClassificationDTO, tenant_id: int | None = None) -> USALIClassificationDTO:
		if usali_category.id is None:
			raise ValueError("Category ID is required for update")
		if tenant_id is not None:
			result = await self.session.execute(
				select(TenantUSALICategory)
				.where(
					TenantUSALICategory.id == usali_category.id,
					TenantUSALICategory.tenant_id == tenant_id
				)
			)
		else:
			result = await self.session.execute(
				select(USALICategory).where(USALICategory.id == usali_category.id)
			)
		obj = result.scalar_one_or_none()
		if obj is None:
			raise ValueError(f"Category with ID {usali_category.id} not found")
		
		obj.expense_name = usali_category.expense_name
		obj.category = usali_category.category
		obj.cost_type = usali_category.cost_type
		
		await self.session.flush()
		await self.session.refresh(obj)
		return USALIClassificationDTO.model_validate(obj)

	async def _update_category_name(self, old_category: str, new_category: str, tenant_id: int | None = None) -> None:
		from sqlalchemy import update
		if tenant_id is not None:
			stmt = (
				update(TenantUSALICategory)
				.where(
					TenantUSALICategory.category == old_category,
					TenantUSALICategory.tenant_id == tenant_id
				)
				.values(category=new_category)
			)
		else:
			stmt = (
				update(USALICategory)
				.where(USALICategory.category == old_category)
				.values(category=new_category)
			)
		await self.session.execute(stmt)

	async def _delete(self, category_id: int, tenant_id: int | None = None) -> None:
		if tenant_id is not None:
			result = await self.session.execute(
				select(TenantUSALICategory)
				.where(
					TenantUSALICategory.id == category_id,
					TenantUSALICategory.tenant_id == tenant_id
				)
			)
			obj = result.scalar_one_or_none()
			if obj is None:
				raise ValueError(f"Category with ID {category_id} not found for tenant {tenant_id}")
			await self.session.delete(obj)
		else:
			result = await self.session.execute(
				select(USALICategory).where(USALICategory.id == category_id)
			)
			obj = result.scalar_one_or_none()
			if obj is None:
				raise ValueError(f"Category with ID {category_id} not found")
			await self.session.delete(obj)

	async def _delete_category(self, category: str, tenant_id: int | None = None) -> None:
		if tenant_id is not None:
			stmt = delete(TenantUSALICategory).where(
				TenantUSALICategory.category == category,
				TenantUSALICategory.tenant_id == tenant_id
			)
		else:
			stmt = delete(USALICategory).where(USALICategory.category == category)
		await self.session.execute(stmt)


class AccountingEntryAbstractRepository(abc.ABC):
	async def add(self, accounting_entry: AccountingEntryDTO) -> None:
		await self._add(accounting_entry)

	@abc.abstractmethod
	async def _add(self, accounting_entry: AccountingEntryDTO) -> None:
		raise NotImplementedError


class AccountingEntrySqlAlchemyRepository(AccountingEntryAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, accounting_entry: AccountingEntryDTO) -> None:
		self.session.add(AccountingEntry(**accounting_entry.model_dump()))


class AccountingHistoricalDataAbstractRepository(abc.ABC):
	async def add(self, accounting_historical_data: AccountingHistoricalDataDTO) -> None:
		await self._add(accounting_historical_data)

	@abc.abstractmethod
	async def _add(self, accounting_historical_data: AccountingHistoricalDataDTO) -> None:
		raise NotImplementedError


class AccountingHistoricalDataSqlAlchemyRepository(AccountingHistoricalDataAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, accounting_historical_data: AccountingHistoricalDataDTO) -> None:
		self.session.add(AccountingHistoricalData(**accounting_historical_data.model_dump()))
