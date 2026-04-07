from typing import Annotated

from faststream import Context
from faststream.kafka import KafkaRouter
from faststream.kafka.message import KafkaMessage

from data_sources.config import settings
from data_sources.domains.avro_serializer import avro_serializer
from data_sources.domains.data_source_base import DataSourceEntity
from data_sources.service_layer.injection_manager import InjectionManager

Message = Annotated[KafkaMessage, Context()]

router = KafkaRouter()
publisher = router.publisher(settings.KAFKA_RESERVATIONS_TOPIC)


@router.subscriber(settings.KAFKA_TOPIC)
async def handle_message(body, message: Message, context: dict = Context()):
	body = avro_serializer.deserialize_message(body, headers=message.headers)
	hotel_id = body.get("hotel_id")
	if not hotel_id:
		print("❌ hotel_id не найден в сообщении")
		return

	data_source: DataSourceEntity = context.data_sources.get(hotel_id)
	if not data_source:
		print(f"⚠️ hotel_id {hotel_id} не найден в data_sources")
		return

	injection_manager = InjectionManager()
	message_to_send, headers = await injection_manager.inject_data_sources(
		data_source, hotel_id, body.get("params", {})
	)

	await publisher.publish(message_to_send, headers=headers, key=str(hotel_id).encode())
