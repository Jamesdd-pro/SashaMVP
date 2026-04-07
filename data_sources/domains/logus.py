from data_sources.domains.data_source_base import PushBasedDataSource


class LogusDataSourceEntity(PushBasedDataSource):
	async def push(self, endpoint_name: str, **kwargs) -> dict:
		if endpoint_name == "get_price":
			return await self._handle_logus_prices(**kwargs)
		else:
			return await super().push(endpoint_name, **kwargs)

	async def _handle_logus_prices(self, **kwargs) -> dict:
		return await super().push("get_price", **kwargs)
