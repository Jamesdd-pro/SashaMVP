from data_sources.adapters.orm import DataSource, DataSourceConfig
from data_sources.domains import (
	DataSourceConfigEntity,
	DataSourceEntity,
	DataSourceFactory,
)


def map_data_source_config_orm_to_entity(
	data_source_config_orm: DataSourceConfig,
) -> DataSourceConfigEntity:
	"""Преобразует ORM модель DataSourceConfig в доменную сущность"""
	return DataSourceConfigEntity(data_source_config_orm)


def map_data_source_orm_to_entity(
	data_source_orm: DataSource,
) -> DataSourceEntity:
	"""Преобразует ORM модель DataSource в доменную сущность"""
	data_source_config_entity = map_data_source_config_orm_to_entity(
		data_source_orm.data_source_config
	)

	return DataSourceFactory.create_data_source(data_source_orm, data_source_config_entity)
