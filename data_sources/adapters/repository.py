from abc import ABC, abstractmethod
from typing import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from data_sources.adapters.mappers import map_data_source_orm_to_entity
from data_sources.adapters.orm import DataSource
from data_sources.domains import DataSourceEntity


class DataSourceAbstractRepository(ABC):
	async def add(self, data_source: DataSourceEntity) -> None:
		await self._add(data_source)

	async def get_all(self) -> Sequence[DataSourceEntity]:
		return await self._get_all()

	@abstractmethod
	async def _add(self, data_source: DataSourceEntity) -> None:
		raise NotImplementedError

	@abstractmethod
	async def _get_all(self) -> list[DataSourceEntity]:
		raise NotImplementedError


class DataSourceSQLAlchemyRepository(DataSourceAbstractRepository):
	def __init__(self, session: AsyncSession):
		self.session = session

	async def _add(self, data_source: DataSourceEntity) -> None:
		self.session.add(data_source)

	async def _get_all(self) -> list[DataSourceEntity]:
		query = select(DataSource).options(selectinload(DataSource.data_source_config))
		result = await self.session.execute(query)
		orm_objects = result.scalars().all()

		# Принудительно загружаем связанные данные
		for obj in orm_objects:
			if hasattr(obj, "data_source_config") and obj.data_source_config is not None:
				# Принудительно обращаемся к атрибутам, чтобы загрузить их
				_ = obj.data_source_config.id
				_ = obj.data_source_config.name
				_ = obj.data_source_config.host
				_ = obj.data_source_config.port
				_ = obj.data_source_config.auth_type
				_ = obj.data_source_config.endpoints

		return [map_data_source_orm_to_entity(data_source) for data_source in orm_objects]
