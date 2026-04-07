#!/usr/bin/env python

import asyncio
from datetime import datetime, timedelta

from data_sources.adapters.kafka_event_producer import kafka_producer
from data_sources.config import settings
from data_sources.domains.avro_serializer import avro_serializer


async def generate_messages() -> list[dict]:
	get_reservations_task = {
		"name": "pull_reservations_group_1",
		"time_to_execute": datetime.now() + timedelta(seconds=10),
		"hotel_ids": [1, 2, 3],
		"method": "get_reservations",
		"date_range": {
			"date_from": datetime.now().isoformat(),
			"date_to": (datetime.now() + timedelta(days=1)).isoformat(),
		},
	}
	result = []
	for hotel_id in get_reservations_task["hotel_ids"]:
		get_reservations_event = {
			"hotel_id": hotel_id,
			"date_range": get_reservations_task["date_range"],
			"event_type": get_reservations_task["method"],
		}
		result.append(get_reservations_event)
	return result


async def main() -> None:
	messages = await generate_messages()

	# Используем async context manager для producer'а
	async with kafka_producer:
		for message in messages:
			data, headers = avro_serializer.serialize_message(message, "collect-data-event-value")
			event_id = await kafka_producer.send_message(
				topic=settings.KAFKA_TOPIC,
				message=data,
				event_type="reservation_request",
				custom_headers=headers,
			)
			print(f"📤 Отправлено сообщение с event_id: {event_id}")


if __name__ == "__main__":
	asyncio.run(main())
