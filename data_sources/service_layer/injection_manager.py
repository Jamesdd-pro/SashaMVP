from data_sources.domains.avro_serializer import avro_serializer
from data_sources.domains.data_source_base import DataSourceEntity


class InjectionManager:
	def __init__(self) -> None: ...

	async def inject_data_sources(
		self, data_source: DataSourceEntity, hotel_id: str, params: dict
	) -> None:
		# async with data_source as data_source:
		#     result = await data_source.push(
		#         endpoint_name=validated_body.get('event_type'),
		#         **validated_body.get('params', {})
		#     )
		#     print(f"Результат запроса: {result}")

		result = {
			"hotel_id": str(hotel_id),
			"domain": "pms",
			"entity": "reservation",
			"amount": 100,
		}

		message_to_send, headers = avro_serializer.serialize_message(result, "reservations-value")

		return message_to_send, headers
