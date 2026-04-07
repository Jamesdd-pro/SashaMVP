import json
import struct
import time
from io import BytesIO
from typing import Any, Dict, Tuple, Union

import fastavro
import requests
from fastavro import parse_schema, schemaless_reader, schemaless_writer

from data_sources.config import settings

print(f"settings.SCHEMA_REGISTRY_URL: {settings.SCHEMA_REGISTRY_URL}")


class AvroSerializer:
	def __init__(self):
		self._schemas_cache = {}
		self._parsed_schemas_cache = {}
		self._schema_ids_cache = {}
		self._load_all_schemas()

	def _load_all_schemas(self):
		try:
			response = requests.get(f"{settings.SCHEMA_REGISTRY_URL}/subjects")
			response.raise_for_status()
			subjects = response.json()
			print(f"📋 Найдено {len(subjects)} схем в Schema Registry")

			for subject_name in subjects:
				try:
					schema, schema_id = self._load_schema_from_registry(subject_name)
					if schema:
						self._schemas_cache[subject_name] = schema
						self._parsed_schemas_cache[subject_name] = parse_schema(schema)
						self._schema_ids_cache[subject_name] = schema_id
						print(f"✅ Схема {subject_name} (ID: {schema_id}) загружена и кэширована")
					else:
						print(f"⚠️ Не удалось загрузить схему {subject_name}")
				except Exception as e:
					print(f"❌ Ошибка загрузки схемы {subject_name}: {e}")

			print(f"🎯 Всего закэшировано схем: {len(self._schemas_cache)}")
		except Exception as e:
			print(f"❌ Ошибка получения списка схем из Schema Registry: {e}")

	def _load_schema_from_registry(self, subject_name: str) -> Tuple[Dict[str, Any], int]:
		try:
			response = requests.get(
				f"{settings.SCHEMA_REGISTRY_URL}/subjects/{subject_name}/versions/latest"
			)
			response.raise_for_status()
			schema_data = response.json()
			schema = json.loads(schema_data["schema"])
			schema_id = schema_data["id"]
			return schema, schema_id
		except Exception as e:
			print(f"⚠️ Не удалось загрузить схему {subject_name} из Schema Registry: {e}")
			return None, None

	def _get_schema(self, schema_name: str) -> Tuple[Dict[str, Any], Any, int]:
		if schema_name not in self._schemas_cache:
			raise ValueError(f"Схема {schema_name} не найдена в кэше")
		return (
			self._schemas_cache[schema_name],
			self._parsed_schemas_cache[schema_name],
			self._schema_ids_cache[schema_name],
		)

	def _create_headers(
		self, message_id: str = None, correlation_id: str = None
	) -> Dict[str, str]:
		headers = {}

		if message_id:
			headers["message_id"] = message_id

		headers["timestamp"] = str(int(time.time() * 1000))

		if correlation_id:
			headers["correlation_id"] = correlation_id

		headers["source_service"] = "data-sources"
		headers["version"] = "1.0"

		return headers

	def serialize_message(
		self,
		data: Dict[str, Any],
		schema_name: str,
		message_id: str = None,
		correlation_id: str = None,
	) -> Tuple[bytes, Dict[str, str]]:
		_, parsed_schema, schema_id = self._get_schema(schema_name)
		validated_data = self._validate_data(data, parsed_schema)

		# output = BytesIO()
		# writer(output, parsed_schema, [validated_data])
		out = BytesIO()
		schemaless_writer(out, parsed_schema, validated_data)

		headers = self._create_headers(message_id, correlation_id)
		final_bytes = b"\x00" + struct.pack(">I", schema_id) + out.getvalue()

		return final_bytes, headers

	def deserialize_message(self, data: bytes, headers: Dict[str, str] = None) -> Dict[str, Any]:
		"""
		Десериализация байтов, которые содержат:
		[magic byte (1)] + [schema id (4)] + [Avro payload]
		"""
		if len(data) < 5:
			raise ValueError("Данные слишком короткие для Avro с Schema Registry")

		magic_byte = data[0]
		if magic_byte != 0:
			raise ValueError(f"Неверный magic byte: {magic_byte}")

		schema_id = struct.unpack(">I", data[1:5])[0]

		# Находим schema_name по schema_id
		schema_name = None
		for name, sid in self._schema_ids_cache.items():
			if sid == schema_id:
				schema_name = name
				break
		if schema_name is None:
			raise ValueError(f"Schema ID {schema_id} не найден в кэше")

		_, parsed_schema, _ = self._get_schema(schema_name)

		# Сами Avro-данные
		avro_bytes = data[5:]
		input_stream = BytesIO(avro_bytes)
		result = schemaless_reader(input_stream, parsed_schema)

		# Добавляем headers (если есть)
		if headers:
			result["_headers"] = headers
			if "message_id" in headers:
				result["message_id"] = headers["message_id"]
			if "correlation_id" in headers:
				result["correlation_id"] = headers["correlation_id"]
			if "timestamp" in headers:
				result["timestamp"] = int(headers["timestamp"])
			if "source_service" in headers:
				result["source_service"] = headers["source_service"]
			if "version" in headers:
				result["version"] = headers["version"]
		print(f"result: {result}")
		return result

	def _validate_data(self, data: Dict[str, Any], schema: Any) -> Dict[str, Any]:
		try:
			fastavro.validate(data, schema)
			return data
		except Exception as e:
			raise ValueError(f"Ошибка валидации данных: {e}")

	def validate_message(
		self, message: Union[str, bytes, Dict], schema_name: str
	) -> Dict[str, Any]:
		if isinstance(message, bytes):
			return self.deserialize_message(message, schema_name)
		elif isinstance(message, str):
			try:
				data = json.loads(message)
				_, parsed_schema, _ = self._get_schema(schema_name)
				return self._validate_data(data, parsed_schema)
			except json.JSONDecodeError:
				raise ValueError("Неверный JSON формат")
		elif isinstance(message, dict):
			_, parsed_schema, _ = self._get_schema(schema_name)
			return self._validate_data(message, parsed_schema)
		else:
			raise ValueError(f"Неподдерживаемый тип сообщения: {type(message)}")


avro_serializer = AvroSerializer()
