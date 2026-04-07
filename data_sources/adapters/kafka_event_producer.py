import uuid
from datetime import datetime
from typing import Any, Dict, Optional

from aiokafka import AIOKafkaProducer


class KafkaEventProducer:
	def __init__(self, bootstrap_servers: str = "localhost:29092"):
		self.bootstrap_servers = bootstrap_servers
		self.producer: Optional[AIOKafkaProducer] = None

	async def start(self):
		if not self.producer:
			print(
				f"🔧 Создаю AIOKafkaProducer с bootstrap_servers={self.bootstrap_servers}",
				flush=True,
			)
			self.producer = AIOKafkaProducer(
				bootstrap_servers=self.bootstrap_servers,
			)
			await self.producer.start()
			print("✅ AIOKafkaProducer запущен", flush=True)

	async def stop(self):
		if self.producer:
			await self.producer.stop()
			self.producer = None

	async def send_event(
		self,
		topic: str,
		message: Dict[str, Any],
		event_type: str = "default",
		custom_headers: Optional[Dict[str, str]] = None,
	) -> str:
		if not self.producer:
			await self.start()
		event_id = str(uuid.uuid4())
		headers = [
			("event_id", event_id.encode()),
			("event_type", event_type.encode()),
			("timestamp", datetime.now().isoformat().encode()),
		]
		if custom_headers:
			headers += [(k, str(v).encode()) for k, v in custom_headers.items()]
		print(f"📤 Отправляю сообщение в топик {topic} с event_id={event_id}", flush=True)
		await self.producer.send_and_wait(topic=topic, value=message, headers=headers)
		print(f"✅ Сообщение с event_id={event_id} успешно отправлено", flush=True)
		return event_id

	async def send_message(
		self,
		topic: str,
		message: Dict[str, Any],
		event_type: str = "default",
		custom_headers: Optional[Dict[str, str]] = None,
	) -> str:
		return await self.send_event(topic, message, event_type, custom_headers)

	async def __aenter__(self):
		await self.start()
		return self

	async def __aexit__(self, exc_type, exc_val, exc_tb):
		await self.stop()


kafka_producer = KafkaEventProducer()
