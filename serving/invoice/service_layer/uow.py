from __future__ import annotations

import abc
from typing import Any, Callable

from sqlalchemy.ext.asyncio import (
	AsyncSession,
	async_sessionmaker,
	create_async_engine,
)

from serving.config import settings
from serving.invoice.adapters import repository
from serving.compute.adapters.repository import USALICategorySqlAlchemyRepository, USALICategoryAbstractRepository
from serving.tenant.adapters.repository import TenantAIContextSqlAlchemyRepository, TenantAIContextAbstractRepository


class AbstractUnitOfWork(abc.ABC):
	invoices: repository.InvoiceAbstractRepository
	invoice_files: repository.InvoiceFileAbstractRepository
	invoice_events: repository.InvoiceEventAbstractRepository
	invoice_lines: repository.InvoiceLineAbstractRepository
	usali_categories: USALICategoryAbstractRepository
	tenant_ai_contexts: TenantAIContextAbstractRepository

	def __init__(self) -> None:
		self._committed: bool = False

	async def __aenter__(self) -> AbstractUnitOfWork:
		self._committed = False
		return self

	async def __aexit__(self, *args: Any) -> None:
		# Откатываем только если не был сделан commit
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
		self.invoices = repository.InvoiceSqlAlchemyRepository(self.session)
		self.invoice_files = repository.InvoiceFileSqlAlchemyRepository(self.session)
		self.invoice_events = repository.InvoiceEventSqlAlchemyRepository(self.session)
		self.invoice_lines = repository.InvoiceLineSqlAlchemyRepository(self.session)
		self.usali_categories = USALICategorySqlAlchemyRepository(self.session)
		self.tenant_ai_contexts = TenantAIContextSqlAlchemyRepository(self.session)
		return await super().__aenter__()

	async def __aexit__(self, *args: Any) -> None:
		await super().__aexit__(*args)
		await self.session.close()

	async def _commit(self) -> None:
		await self.session.flush()
		await self.session.commit()

	async def rollback(self) -> None:
		await self.session.rollback()

