from typing import Type

from data_sources.adapters.orm import DataSource
from data_sources.domains.data_source_base import (
	DataSourceConfigEntity,
	DataSourceEntity,
	PushBasedDataSource,
)
from data_sources.domains.logus import LogusDataSourceEntity


class DataSourceFactory:
	_data_source_types: dict[str, Type[DataSourceEntity]] = {
		"default": PushBasedDataSource,
		"logus": LogusDataSourceEntity,
	}

	@classmethod
	def create_data_source(
		cls, data_source_orm: DataSource, data_source_config_entity: DataSourceConfigEntity
	) -> DataSourceEntity:
		source_type = data_source_config_entity.name.lower()

		if source_type not in cls._data_source_types:
			data_source_class = cls._data_source_types["default"]
		else:
			data_source_class = cls._data_source_types[source_type]

		return data_source_class(data_source_orm, data_source_config_entity)
