from data_sources.domains import DataSourceEntity
from data_sources.service_layer.uow import AbstractUnitOfWork, SqlAlchemyUoW


class DataSourcesManager:
	def __init__(self, uow: AbstractUnitOfWork | None = None) -> None:
		self.uow = uow if uow else SqlAlchemyUoW()

	async def get_all_configs(self) -> dict[int, DataSourceEntity]:
		async with self.uow:
			data_sources = await self.uow.data_sources.get_all()
			data_sources_to_web = {
				data_source.tenant_id: data_source for data_source in data_sources
			}
			return data_sources_to_web
