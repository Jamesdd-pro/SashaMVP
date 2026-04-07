from dataclasses import dataclass
from enum import Enum

import aiohttp

from data_sources.domains.utils import transform_params


class AuthType(Enum):
	BASIC = "basic"
	BEARER = "bearer"
	DIGEST = "digest"
	API_KEY = "api_key"
	CUSTOM = "custom"
	OAUTH2 = "oauth2"


@dataclass
class Endpoint:
	url: str
	method: str
	transform_params: dict


@dataclass
class AuthConfig:
	type: AuthType
	endpoint: Endpoint
	credentials: dict


class Auth:
	def __init__(
		self,
		base_url: str,
		type: AuthType,
		endpoint: Endpoint,
		credentials: dict,
	) -> None:
		self.base_url = base_url
		self.config = AuthConfig(type=type, endpoint=endpoint, credentials=credentials)

	async def authenticate(self, session: aiohttp.ClientSession) -> dict:
		if self.config.type == AuthType.BASIC:
			return await self._basic_auth(session)
		elif self.config.type == AuthType.BEARER:
			return await self._oauth2_auth(session)
		else:
			raise ValueError("Invalid authentication type")

	async def _basic_auth(self, session: aiohttp.ClientSession) -> dict:
		if self.config.credentials.get("username") and self.config.credentials.get("password"):
			async with session.request(
				url=f"{self.base_url}/{self.config.endpoint.url}",
				method=self.config.endpoint.method,
				params=transform_params(
					self.config.endpoint.transform_params,
					**self.config.credentials,
				),
				headers={"Content-Type": "application/json"},
			) as resp:
				if resp.status != 200:
					raise Exception(f"Failed to authenticate: {resp.status}")
				else:
					token = await resp.json()
				return {
					"Content-Type": "application/json",
					"Authorization": f"Bearer {token.get('Token')}",
				}
		else:
			raise ValueError("Username and password are required")

	async def _oauth2_auth(self, session: aiohttp.ClientSession) -> dict:
		async with session.request(
			url=f"{self.base_url}/{self.config.endpoint.url}",
			method=self.config.endpoint.method,
			params=transform_params(
				self.config.endpoint.transform_params,
				**self.config.credentials,
			),
			headers={"Content-Type": "application/json"},
		) as resp:
			return {
				"Content-Type": "application/json",
				"Authorization": f"Bearer {resp.json().get('Token')}",
			}
