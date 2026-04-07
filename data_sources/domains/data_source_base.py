from abc import ABC
from dataclasses import dataclass

import aiohttp

from data_sources.adapters.orm import DataSource, DataSourceConfig
from data_sources.domains.auth_base import Auth, AuthType
from data_sources.domains.utils import transform_params


@dataclass
class Endpoint:
	url: str
	method: str
	transform_params: dict


class DataSourceConfigEntity(ABC):
	id: int
	name: str
	host: str
	port: int
	auth_type: AuthType
	endpoints: dict[str, Endpoint]

	def __init__(self, data_source_config_orm: DataSourceConfig) -> None:
		self.id = data_source_config_orm.id
		self.name = data_source_config_orm.name
		self.host = data_source_config_orm.host
		self.port = data_source_config_orm.port
		self.auth_type = AuthType(data_source_config_orm.auth_type)
		self.endpoints = {
			key: Endpoint(**value) for key, value in data_source_config_orm.endpoints.items()
		}

	def to_dto(self) -> dict:
		return {
			"id": self.id,
			"name": self.name,
			"host": self.host,
			"port": self.port,
			"auth_type": self.auth_type,
			"endpoints": self.endpoints,
		}

	@property
	def base_url(self) -> str:
		return f"{self.host}:{self.port}" if self.port else self.host


class DataSourceEntity(ABC):
	id: int
	tenant_id: int
	destination_tenant_id: int
	data_source_config_id: int
	data_source_config: DataSourceConfigEntity
	credentials: dict
	is_active: bool
	timeout: int
	retry_attempts: int
	retry_delay: int

	def __init__(
		self,
		data_source_orm: DataSource,
		data_source_config_entity: DataSourceConfigEntity,
	) -> None:
		self.id = data_source_orm.id
		self.tenant_id = data_source_orm.tenant_id
		self.destination_tenant_id = data_source_orm.destination_tenant_id
		self.data_source_config_id = data_source_orm.data_source_config_id
		self.data_source_config = data_source_config_entity
		self.credentials = data_source_orm.credentials
		self.is_active = data_source_orm.is_active
		self.timeout = data_source_orm.timeout
		self.retry_attempts = data_source_orm.retry_attempts
		self.retry_delay = data_source_orm.retry_delay
		self.auth = Auth(
			self.data_source_config.base_url,
			self.data_source_config.auth_type,
			self.data_source_config.endpoints.get("auth"),
			self.credentials,
		)

	async def __aenter__(self):
		self.session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=self.timeout))
		self.auth_headers = await self._authenticate()
		return self

	async def __aexit__(self, exc_type, exc_val, exc_tb):
		if self.session:
			await self.session.close()

	async def _authenticate(self) -> dict:
		return await self.auth.authenticate(self.session)

	def to_dto(self) -> dict:
		return {
			"id": self.id,
			"tenant_id": self.tenant_id,
			"destination_tenant_id": self.destination_tenant_id,
			"data_source_config_id": self.data_source_config_id,
			"data_source_config": self.data_source_config.to_dto(),
			"credentials": self.credentials,
			"is_active": self.is_active,
			"timeout": self.timeout,
			"retry_attempts": self.retry_attempts,
			"retry_delay": self.retry_delay,
		}

	async def push(self, endpoint_name: str, **kwargs) -> dict:
		raise NotImplementedError("Subclasses must implement this method")


class PushBasedDataSource(DataSourceEntity):
	async def push(self, endpoint_name: str, **kwargs) -> dict:
		endpoint_config = self.data_source_config.endpoints.get(endpoint_name, {})
		if not endpoint_config:
			raise ValueError(f"Эндпоинт '{endpoint_name}' не найден")

		endpoint = Endpoint(
			url=endpoint_config.get("url"),
			method=endpoint_config.get("method"),
			transform_params=endpoint_config.get("transform_params", {}),
		)

		params = await self._transform_params(endpoint.transform_params, **kwargs)
		return await self._push(
			endpoint.method,
			f"{self.data_source_config.base_url}/{endpoint.url}",
			params,
			self.auth_headers,
		)

	async def _transform_params(self, params: dict, **kwargs) -> dict:
		return transform_params(params, **kwargs)

	async def _push(self, method: str, url: str, params: dict, headers: dict) -> dict:
		async with self.session.request(method, url, params=params, headers=headers) as response:
			response_text = await response.text()
			return {
				"status": response.status,
				"data": response_text,
				"headers": dict(response.headers),
				"url": str(response.url),
			}


class PullBasedDataSource(DataSourceEntity): ...
