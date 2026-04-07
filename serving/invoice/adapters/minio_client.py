import io
import uuid
from datetime import datetime
from typing import BinaryIO

from minio import Minio
from minio.error import S3Error

from serving.config import settings
from serving.logging_setup import get_logger

logger = get_logger()


class MinIOClient:
	def __init__(self):
		minio_endpoint = f"{settings.MINIO_HOST}:{settings.MINIO_PORT}"
		self.client = Minio(
			minio_endpoint,
			access_key=settings.MINIO_ACCESS_KEY,
			secret_key=settings.MINIO_SECRET_KEY,
			secure=settings.MINIO_SECURE,
		)
		self.bucket_name = settings.MINIO_BUCKET_NAME

	async def ensure_bucket_exists(self) -> None:
		"""Создает bucket если его нет"""
		try:
			if not self.client.bucket_exists(self.bucket_name):
				self.client.make_bucket(self.bucket_name)
				logger.info(f"Bucket '{self.bucket_name}' created")
		except S3Error as e:
			logger.error(f"Error creating bucket: {e}")
			raise

	async def upload_file(
		self,
		file_data: BinaryIO,
		file_name: str,
		tenant_id: int,
		content_type: str = "application/pdf",
	) -> str:
		"""
		Загружает файл в MinIO и возвращает URL
		
		Args:
			file_data: Бинарные данные файла
			file_name: Имя файла
			tenant_id: ID tenant для организации файлов
			content_type: MIME тип файла
		
		Returns:
			URL файла в MinIO (путь относительно API)
		"""
		await self.ensure_bucket_exists()

		# Генерируем уникальное имя файла
		file_extension = file_name.split(".")[-1] if "." in file_name else "pdf"
		unique_file_name = f"{uuid.uuid4()}.{file_extension}"
		
		# Путь в bucket: tenant_id/год/месяц/уникальное_имя
		now = datetime.now()
		object_name = f"{tenant_id}/{now.year}/{now.month:02d}/{unique_file_name}"

		try:
			# Читаем данные файла
			file_data.seek(0)
			file_bytes = file_data.read()
			file_length = len(file_bytes)

			# Загружаем в MinIO
			self.client.put_object(
				self.bucket_name,
				object_name,
				io.BytesIO(file_bytes),
				file_length,
				content_type=content_type,
			)

			# Формируем URL для доступа к файлу (путь относительно API)
			file_url = object_name
			logger.info(f"File uploaded successfully: {object_name}")
			return file_url

		except S3Error as e:
			logger.error(f"Error uploading file to MinIO: {e}")
			raise

	async def get_file_url(self, object_name: str) -> str:
		"""
		Возвращает URL для доступа к файлу
		
		Args:
			object_name: Имя объекта в MinIO
		
		Returns:
			URL файла
		"""
		return f"/api/invoices/files/{object_name}"

	async def get_file(self, object_name: str) -> bytes:
		"""
		Получает файл из MinIO
		
		Args:
			object_name: Имя объекта в MinIO в формате tenant_id/year/month/filename.pdf
		
		Returns:
			Бинарные данные файла
		"""
		try:
			response = self.client.get_object(self.bucket_name, object_name)
			file_data = response.read()
			response.close()
			response.release_conn()
			return file_data
		except S3Error as e:
			logger.error(f"Error getting file from MinIO: {e}")
			raise

	async def delete_file(self, object_name: str) -> None:
		"""
		Удаляет файл из MinIO
		
		Args:
			object_name: Имя объекта в MinIO в формате tenant_id/year/month/filename.pdf
		"""
		try:
			self.client.remove_object(self.bucket_name, object_name)
			logger.info(f"File deleted successfully: {object_name}")
		except S3Error as e:
			logger.error(f"Error deleting file from MinIO: {e}")
			raise

	async def download_file(self, object_name: str) -> bytes:
		"""
		Alias for get_file - downloads file from MinIO.
		
		Args:
			object_name: Path to file in MinIO
		
		Returns:
			File bytes
		"""
		return await self.get_file(object_name)


# Alias for backwards compatibility
MinioClient = MinIOClient
