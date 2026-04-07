from __future__ import annotations

import abc
from typing import Any, Callable

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from data_sources.adapters import repository
from data_sources.config import settings


class AbstractUnitOfWork(abc.ABC):
	data_sources: repository.DataSourceAbstractRepository

	async def __aenter__(self) -> AbstractUnitOfWork:
		return self

	async def __aexit__(self, *args: Any) -> None:
		await self.rollback()

	async def commit(self) -> None:
		await self._commit()

	@abc.abstractmethod
	async def _commit(self) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def rollback(self) -> None:
		raise NotImplementedError


DEFAULT_SESSION_FACTORY = sessionmaker(
	expire_on_commit=False,
	bind=create_async_engine(
		settings.PG_DSN,
		isolation_level="REPEATABLE READ",
		future=True,
		echo=False,
		pool_size=20,
		max_overflow=0,
	),
	class_=AsyncSession,
)  # type: ignore


class SqlAlchemyUoW(AbstractUnitOfWork):
	def __init__(self, session_factory: Callable = DEFAULT_SESSION_FACTORY) -> None:
		self.session_factory = session_factory

	async def __aenter__(self) -> AbstractUnitOfWork:
		self.session: AsyncSession = self.session_factory()
		self.data_sources = repository.DataSourceSQLAlchemyRepository(self.session)
		return await super().__aenter__()

	async def __aexit__(self, *args: Any) -> None:
		await super().__aexit__(*args)
		# Отвязываем все объекты от сессии перед её закрытием
		self.session.expunge_all()
		await self.session.close()

	async def _commit(self) -> None:
		await self.session.commit()

	async def rollback(self) -> None:
		await self.session.rollback()


class FakeUoW(AbstractUnitOfWork):
	def __init__(self) -> None:
		self.data_sources = repository.DataSourceFakeRepository()

	async def _commit(self) -> None:
		pass

	async def rollback(self) -> None:
		pass
