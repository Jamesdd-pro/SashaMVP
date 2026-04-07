from __future__ import annotations

import abc
from typing import Any, Callable

from sqlalchemy.ext.asyncio import (
	AsyncSession,
	async_sessionmaker,
	create_async_engine,
)

from serving.config import settings
from serving.purchase_order.adapters import repository


class AbstractUnitOfWork(abc.ABC):
	purchase_orders: repository.PurchaseOrderAbstractRepository
	address_presets: repository.AddressPresetAbstractRepository
	purchase_order_history: repository.PurchaseOrderHistoryAbstractRepository
	purchase_order_files: repository.PurchaseOrderFileAbstractRepository
	purchase_order_invoices: repository.PurchaseOrderInvoiceAbstractRepository

	def __init__(self) -> None:
		self._committed: bool = False

	async def __aenter__(self) -> AbstractUnitOfWork:
		self._committed = False
		return self

	async def __aexit__(self, *args: Any) -> None:
		# Rollback only if commit was not called
		if not self._committed:
			await self.rollback()

	async def commit(self) -> None:
		await self._commit()
		self._committed = True

	@abc.abstractmethod
	async def _commit(self) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def rollback(self) -> None:
		raise NotImplementedError


async_session_maker = async_sessionmaker(
	create_async_engine(
		str(settings.PG_DSN),
		isolation_level="REPEATABLE READ",
		future=True,
		echo=False,
		pool_size=20,
		max_overflow=0,
	),
	expire_on_commit=False,
)


class SqlAlchemyUoW(AbstractUnitOfWork):
	def __init__(self, session_factory: Callable = async_session_maker) -> None:
		super().__init__()
		self.session_factory = session_factory

	async def __aenter__(self) -> AbstractUnitOfWork:
		self.session: AsyncSession = self.session_factory()
		self.purchase_orders = repository.PurchaseOrderSqlAlchemyRepository(self.session)
		self.address_presets = repository.AddressPresetSqlAlchemyRepository(self.session)
		self.purchase_order_history = repository.PurchaseOrderHistorySqlAlchemyRepository(self.session)
		self.purchase_order_files = repository.PurchaseOrderFileSqlAlchemyRepository(self.session)
		self.purchase_order_invoices = repository.PurchaseOrderInvoiceSqlAlchemyRepository(self.session)
		return await super().__aenter__()

	async def __aexit__(self, *args: Any) -> None:
		await super().__aexit__(*args)
		await self.session.close()

	async def _commit(self) -> None:
		await self.session.flush()
		await self.session.commit()

	async def rollback(self) -> None:
		await self.session.rollback()

