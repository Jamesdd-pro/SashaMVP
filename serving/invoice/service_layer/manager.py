from typing import Annotated
from fastapi import Depends, UploadFile
from decimal import Decimal
from datetime import date

from serving.invoice.dto.schemas import (
	InvoiceDTO,
	InvoiceFileDTO,
	InvoiceEventDTO,
	InvoiceLineDTO,
	InvoiceStatusEnum,
	InvoiceFileTypeEnum,
	InvoiceFileSourceEnum,
	InvoiceEventTypeEnum,
)
from serving.invoice.service_layer.uow import SqlAlchemyUoW
from serving.invoice.adapters.minio_client import MinIOClient
from serving.invoice.service_layer import exceptions
from serving.invoice.service_layer.invoice_parser import parse_invoice, InvoiceParserResult
from serving.invoice.service_layer.gemini_context import (
	GeminiContextManager,
	learn_from_correction,
	add_successful_example,
)
from serving.user.entrypoints.schemas import UserResponse
from serving.tenant.dto.schemas import TenantAIContextDTO
from serving.logging_setup import get_logger

logger = get_logger()


def _compare_values(old_val, new_val) -> bool:
	"""Compare two values, handling Decimal and other types."""
	if old_val is None and new_val is None:
		return True
	if old_val is None or new_val is None:
		return False
	# Convert to string for comparison to handle Decimal vs float
	return str(old_val) == str(new_val)


def _get_invoice_changes(existing: InvoiceDTO, updated: InvoiceDTO) -> dict:
	"""
	Compare two invoices and return a dict of changes.
	Returns: {"field_name": {"old": old_value, "new": new_value}, ...}
	"""
	changes = {}
	fields_to_track = [
		"supplier_name", "invoice_date", "total_amount", "vat_amount", 
		"currency", "status", "usali_categories_summary", 
		"classification_confidence", "ai_reasoning_summary"
	]
	
	for field in fields_to_track:
		old_val = getattr(existing, field, None)
		new_val = getattr(updated, field, None)
		
		if not _compare_values(old_val, new_val):
			changes[field] = {
				"old": str(old_val) if old_val is not None else None,
				"new": str(new_val) if new_val is not None else None,
			}
	
	return changes


def _get_line_changes(existing: InvoiceLineDTO, updated: InvoiceLineDTO) -> dict:
	"""
	Compare two invoice lines and return a dict of changes.
	Returns: {"field_name": {"old": old_value, "new": new_value}, ...}
	"""
	changes = {}
	fields_to_track = [
		"description", "quantity", "unit_price", "total_amount", "vat_rate",
		"referencia", "discount", "usali_category", "expense_account", 
		"department", "tenant_usali_category_id", "ai_confidence", "ai_reasoning"
	]
	
	for field in fields_to_track:
		old_val = getattr(existing, field, None)
		new_val = getattr(updated, field, None)
		
		if not _compare_values(old_val, new_val):
			changes[field] = {
				"old": str(old_val) if old_val is not None else None,
				"new": str(new_val) if new_val is not None else None,
			}
	
	return changes


class InvoiceManager:
	def __init__(self) -> None:
		super().__init__()
		self.uow = SqlAlchemyUoW()
		self.minio_client = MinIOClient()

	def check_user_has_access_to_tenant(
		self,
		user: UserResponse,
		tenant_id: int,
	) -> bool:
		"""Проверяет, есть ли у пользователя доступ к tenant"""
		for participation in user.participations:
			if participation.tenant_id == tenant_id:
				return True
		return False

	async def upload_invoice_files(
		self,
		files: list[UploadFile],
		tenant_id: int,
		user: UserResponse,
	) -> tuple[int, list[str]]:
		"""
		Загружает файлы инвойса в MinIO и создает записи в БД со статусом NEW.
		Парсинг происходит асинхронно в отдельном микросервисе (invoice-worker).
		
		Args:
			files: Список файлов для загрузки
			tenant_id: ID tenant, к которому привязан invoice
			user: Пользователь, загружающий файлы
		
		Returns:
			Tuple с ID последнего созданного invoice и списком URL файлов
		"""
		logger.info(f"[UPLOAD] Starting upload_invoice_files: tenant_id={tenant_id}, user_id={user.id}, files_count={len(files)}")
		
		# Проверяем доступ пользователя к tenant
		if not self.check_user_has_access_to_tenant(user, tenant_id):
			logger.error(f"[UPLOAD] User {user.id} does not have access to tenant {tenant_id}")
			raise exceptions.UserNotAuthorizedForTenantError

		if not files:
			raise ValueError("No files provided")

		created_invoice_ids: list[int] = []
		file_urls: list[str] = []

		# Создаем отдельный invoice для каждого файла (быстро, без парсинга)
		for file in files:
			invoice_id: int | None = None
			file_url: str | None = None

			# Определяем тип файла
			file_type = InvoiceFileTypeEnum.PDF
			if file.content_type:
				if "image" in file.content_type:
					file_type = InvoiceFileTypeEnum.IMAGE
				elif "pdf" in file.content_type:
					file_type = InvoiceFileTypeEnum.PDF

			async with self.uow:
				try:
					# Создаем invoice со статусом NEW (будет обработан invoice-worker)
					invoice = InvoiceDTO(
						supplier_name="Processing...",
						invoice_date=date.today(),
						total_amount=Decimal("0.00"),
						status=InvoiceStatusEnum.NEW,
						uploaded_by=user.id,
						tenant_id=tenant_id,
						classification_confidence=None,
						ai_reasoning_summary="Waiting for processing by invoice-worker...",
					)

					logger.debug(f"Creating invoice for tenant {tenant_id}, user {user.id}, file {file.filename}")
					created_invoice = await self.uow.invoices.add(invoice)
					invoice_id = created_invoice.id
					if invoice_id is None:
						raise ValueError("Failed to create invoice")
					logger.info(f"[UPLOAD] Invoice created with ID: {invoice_id} (status=NEW, pending processing)")

					# Загружаем в MinIO
					file_url = await self.minio_client.upload_file(
						file.file,
						file.filename or "invoice.pdf",
						tenant_id=tenant_id,
						content_type=file.content_type or "application/pdf",
					)

					# Формируем полный URL для доступа к файлу через API
					api_file_url = f"/api/invoices/files/{file_url}"

					# Создаем запись о файле (без OCR текста - будет заполнен worker'ом)
					invoice_file = InvoiceFileDTO(
						invoice_id=invoice_id,
						file_url=api_file_url,
						file_type=file_type,
						source=InvoiceFileSourceEnum.MANUAL_UPLOAD,
						ocr_text=None,
					)

					await self.uow.invoice_files.add(invoice_file)
					file_urls.append(api_file_url)
					logger.debug(f"[UPLOAD] Added file record for invoice {invoice_id}: {api_file_url}")

					# Коммитим invoice и файл
					await self.uow.commit()
					logger.info(f"[UPLOAD] Invoice {invoice_id} saved with file {file.filename}")
					
					created_invoice_ids.append(invoice_id)
				except Exception as e:
					logger.error(f"Error in upload_invoice_files for file {file.filename}: {repr(e)}", exc_info=True)
					await self.uow.rollback()
					continue

			# Создаем событие о загрузке
			if invoice_id is not None:
				try:
					upload_event = InvoiceEventDTO(
						invoice_id=invoice_id,
						event_type=InvoiceEventTypeEnum.UPLOADED,
						user_id=user.id,
						description=f"Invoice uploaded: {file.filename or 'invoice.pdf'}. Pending processing.",
						event_metadata={
							"file_name": file.filename or "invoice.pdf",
							"file_url": file_url,
							"status": "pending_processing",
						},
					)
					
					async with self.uow:
						await self.uow.invoice_events.add(upload_event)
						await self.uow.commit()
						logger.debug(f"[UPLOAD] Created upload event for invoice {invoice_id}")
				except Exception as e:
					logger.error(f"Failed to create event for invoice {invoice_id}: {repr(e)}", exc_info=True)

		if not created_invoice_ids:
			raise ValueError("Failed to create any invoices")

		last_invoice_id = created_invoice_ids[-1]
		logger.info(f"[UPLOAD] Created {len(created_invoice_ids)} invoice(s): {created_invoice_ids} (pending processing)")
		return last_invoice_id, file_urls

	def _build_ai_reasoning_summary(self, parse_result: InvoiceParserResult) -> str:
		"""Build AI reasoning summary from parse result."""
		if not parse_result.success:
			return f"Parsing failed: {parse_result.error}"
		
		summary_parts = []
		
		if parse_result.vendor:
			summary_parts.append(f"Vendor: {parse_result.vendor}")
		
		if parse_result.invoice_number:
			summary_parts.append(f"Invoice #: {parse_result.invoice_number}")
		
		summary_parts.append(f"Items extracted: {len(parse_result.items)}")
		
		if parse_result.total_amount:
			summary_parts.append(f"Total amount: {parse_result.total_amount}")
		
		if parse_result.items_total:
			summary_parts.append(f"Items sum: {parse_result.items_total}")
		
		if not parse_result.totals_match:
			summary_parts.append("⚠️ ATTENTION: Total amount does not match sum of items. Manual review required!")
		
		summary_parts.append(f"Confidence: {parse_result.confidence}")
		
		return " | ".join(summary_parts)

	async def get_invoice(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> InvoiceDTO | None:
		"""Получает invoice по ID с проверкой доступа к tenant"""
		async with self.uow:
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				return None

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			files = await self.uow.invoice_files.get_by_invoice_id(invoice_id)
			# Добавляем файлы к invoice (можно расширить DTO если нужно)
			return invoice

	async def get_invoices_by_tenant(
		self,
		tenant_id: int,
		user: UserResponse,
	) -> list[InvoiceDTO]:
		"""Получает все invoices для tenant с проверкой доступа"""
		# Проверяем доступ пользователя к tenant
		if not self.check_user_has_access_to_tenant(user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			invoices = await self.uow.invoices.get_by_tenant_id(tenant_id)
			return invoices

	async def update_invoice(
		self,
		invoice_id: int,
		invoice: InvoiceDTO,
		user: UserResponse,
	) -> InvoiceDTO:
		"""Обновляет invoice с проверкой доступа"""
		async with self.uow:
			# Получаем существующий invoice для проверки доступа
			existing_invoice = await self.uow.invoices.get(invoice_id)
			if not existing_invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, existing_invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Устанавливаем ID и сохраняем неизменяемые поля
			invoice.id = invoice_id
			invoice.tenant_id = existing_invoice.tenant_id
			invoice.uploaded_by = existing_invoice.uploaded_by
			invoice.status = existing_invoice.status  # Статус обновляется отдельно
			# Сохраняем AI поля, если они не переданы
			if invoice.usali_categories_summary is None:
				invoice.usali_categories_summary = existing_invoice.usali_categories_summary
			if invoice.classification_confidence is None:
				invoice.classification_confidence = existing_invoice.classification_confidence
			if invoice.ai_reasoning_summary is None:
				invoice.ai_reasoning_summary = existing_invoice.ai_reasoning_summary

			# Вычисляем изменения ДО обновления
			changes = _get_invoice_changes(existing_invoice, invoice)
			
			updated_invoice = await self.uow.invoices.update(invoice)
			
			# Создаем событие об обновлении с детальной историей изменений
			try:
				# Формируем описание изменений
				changed_fields = list(changes.keys())
				if changed_fields:
					description = f"Invoice updated. Changed fields: {', '.join(changed_fields)}"
				else:
					description = "Invoice updated (no field changes detected)"
				
				event = InvoiceEventDTO(
					invoice_id=invoice_id,
					event_type=InvoiceEventTypeEnum.UPDATED,
					user_id=user.id,
					description=description,
					event_metadata={
						"action": "invoice_updated",
						"changes": changes,
						"changed_fields": changed_fields,
					},
				)
				await self.uow.invoice_events.add(event)
				logger.info(f"Invoice {invoice_id} updated with changes: {changed_fields}")
			except Exception as e:
				logger.error(f"Failed to create event for invoice update: {repr(e)}", exc_info=True)

			await self.uow.commit()
			return updated_invoice

	async def update_invoice_status(
		self,
		invoice_id: int,
		new_status: InvoiceStatusEnum,
		user: UserResponse,
	) -> InvoiceDTO:
		"""Обновляет статус invoice с проверкой доступа и созданием события"""
		async with self.uow:
			# Получаем существующий invoice для проверки доступа
			existing_invoice = await self.uow.invoices.get(invoice_id)
			if not existing_invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, existing_invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Обновляем статус
			existing_invoice.status = new_status
			updated_invoice = await self.uow.invoices.update(existing_invoice)

			# Сохраняем старый статус для истории
			old_status = existing_invoice.status
			
			# Создаем событие об изменении статуса с историей
			try:
				event_type = InvoiceEventTypeEnum.STATUS_CHANGED
				description = f"Invoice status changed from {old_status.value if hasattr(old_status, 'value') else old_status} to {new_status.value}"
				
				# Определяем тип события в зависимости от статуса
				if new_status == InvoiceStatusEnum.APPROVED:
					event_type = InvoiceEventTypeEnum.VERIFIED
					description = f"Invoice verified and approved (was: {old_status.value if hasattr(old_status, 'value') else old_status})"
				elif new_status == InvoiceStatusEnum.REJECTED:
					event_type = InvoiceEventTypeEnum.REJECTED
					description = f"Invoice rejected (was: {old_status.value if hasattr(old_status, 'value') else old_status})"
				elif new_status == InvoiceStatusEnum.PAID:
					event_type = InvoiceEventTypeEnum.PAID
					description = f"Invoice marked as paid (was: {old_status.value if hasattr(old_status, 'value') else old_status})"

				event = InvoiceEventDTO(
					invoice_id=invoice_id,
					event_type=event_type,
					user_id=user.id,
					description=description,
					event_metadata={
						"action": "status_changed",
						"changes": {
							"status": {
								"old": old_status.value if hasattr(old_status, 'value') else str(old_status),
								"new": new_status.value,
							}
						},
						"changed_fields": ["status"],
					},
				)
				await self.uow.invoice_events.add(event)
				logger.info(f"Invoice {invoice_id} status changed: {old_status} -> {new_status}")
			except Exception as e:
				logger.error(f"Failed to create event for status change: {repr(e)}", exc_info=True)

			await self.uow.commit()
			return updated_invoice

	async def delete_invoice(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> None:
		"""
		Удаляет invoice и связанные файлы
		
		Args:
			invoice_id: ID invoice для удаления
			user: Пользователь, выполняющий удаление
		"""
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Получаем все файлы invoice
			files = await self.uow.invoice_files.get_by_invoice_id(invoice_id)
			logger.info(f"Found {len(files)} files for invoice {invoice_id}")

			# Удаляем файлы из MinIO
			for file in files:
				# Извлекаем путь к файлу из file_url (убираем /api/invoices/files/ префикс)
				file_url = file.file_url
				if file_url.startswith("/api/invoices/files/"):
					object_name = file_url.replace("/api/invoices/files/", "")
					try:
						await self.minio_client.delete_file(object_name)
						logger.info(f"Deleted file {object_name} from MinIO")
					except Exception as e:
						logger.warning(f"Failed to delete file {object_name} from MinIO: {e}")

			# Удаляем записи о файлах из БД
			await self.uow.invoice_files.delete_by_invoice_id(invoice_id)
			logger.info(f"Deleted {len(files)} file records from database")

			# Удаляем invoice из БД
			await self.uow.invoices.delete(invoice_id)
			logger.info(f"Marked invoice {invoice_id} for deletion")

			# Применяем изменения
			await self.uow.session.flush()
			logger.info(f"Flushed changes for invoice {invoice_id}")
			await self.uow.commit()
			logger.info(f"Invoice {invoice_id} deleted successfully")

	async def get_invoice_events(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> list[InvoiceEventDTO]:
		"""Получает события для invoice с проверкой доступа"""
		from serving.user.service_layer.uow import SqlAlchemyUoW as UserSqlAlchemyUoW
		
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			logger.info(f"Fetching events for invoice {invoice_id}")
			events = await self.uow.invoice_events.get_by_invoice_id(invoice_id)
			logger.info(f"Found {len(events)} events for invoice {invoice_id}")
			
			# Загружаем информацию о пользователях для событий
			user_ids = {event.user_id for event in events if event.user_id is not None}
			user_map = {}
			if user_ids:
				async with UserSqlAlchemyUoW() as user_uow:
					for user_id in user_ids:
						user_dto = await user_uow.users.get_by_id(user_id)
						if user_dto:
							user_map[user_id] = user_dto.full_name or user_dto.email
			
			# Добавляем username к событиям через event_metadata (временное решение)
			# Или можно расширить InvoiceEventDTO, но это потребует изменений в БД
			for event in events:
				if event.user_id and event.user_id in user_map:
					if event.event_metadata is None:
						event.event_metadata = {}
					event.event_metadata["user_name"] = user_map[event.user_id]
			
			return events

	async def create_invoice_event(
		self,
		invoice_id: int,
		event_type: InvoiceEventTypeEnum,
		user: UserResponse,
		description: str | None = None,
		event_metadata: dict | None = None,
	) -> InvoiceEventDTO:
		"""Создает событие для invoice"""
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			event = InvoiceEventDTO(
				invoice_id=invoice_id,
				event_type=event_type,
				user_id=user.id,
				description=description,
				event_metadata=event_metadata,
			)
			created_event = await self.uow.invoice_events.add(event)
			await self.uow.commit()
			return created_event

	async def get_invoice_lines(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> list[InvoiceLineDTO]:
		"""Получает строки invoice с проверкой доступа"""
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			lines = await self.uow.invoice_lines.get_by_invoice_id(invoice_id)
			return lines

	async def add_invoice_line(
		self,
		invoice_id: int,
		line: InvoiceLineDTO,
		user: UserResponse,
	) -> InvoiceLineDTO:
		"""Добавляет строку к invoice"""
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Устанавливаем invoice_id
			line.invoice_id = invoice_id
			
			# Вычисляем total_amount если не указан
			if line.total_amount is None or line.total_amount == Decimal("0"):
				line.total_amount = line.quantity * line.unit_price

			created_line = await self.uow.invoice_lines.add(line)
			
			# Создаем событие с полной информацией о добавленной строке
			try:
				line_data = {
					"description": line.description,
					"quantity": str(line.quantity),
					"unit_price": str(line.unit_price),
					"total_amount": str(line.total_amount),
					"vat_rate": str(line.vat_rate) if line.vat_rate else None,
					"referencia": line.referencia,
					"discount": str(line.discount) if line.discount else None,
					"usali_category": line.usali_category,
					"tenant_usali_category_id": line.tenant_usali_category_id,
				}
				
				event = InvoiceEventDTO(
					invoice_id=invoice_id,
					event_type=InvoiceEventTypeEnum.UPDATED,
					user_id=user.id,
					description=f"Added invoice line: {line.description}",
					event_metadata={
						"action": "line_added",
						"line_id": created_line.id,
						"line_data": line_data,
					},
				)
				await self.uow.invoice_events.add(event)
				logger.info(f"Invoice {invoice_id}: line {created_line.id} added")
			except Exception as e:
				logger.error(f"Failed to create event for line addition: {repr(e)}", exc_info=True)

			await self.uow.commit()
			return created_line

	async def update_invoice_line(
		self,
		invoice_id: int,
		line: InvoiceLineDTO,
		user: UserResponse,
	) -> InvoiceLineDTO:
		"""Обновляет строку invoice"""
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Проверяем, что строка принадлежит этому invoice
			existing_line = await self.uow.invoice_lines.get(line.id or 0)
			if not existing_line or existing_line.invoice_id != invoice_id:
				raise exceptions.InvoiceNotFoundError

			# Вычисляем изменения ДО обновления
			changes = _get_line_changes(existing_line, line)

			# Устанавливаем invoice_id
			line.invoice_id = invoice_id
			
			# Вычисляем total_amount если не указан
			if line.total_amount is None or line.total_amount == Decimal("0"):
				line.total_amount = line.quantity * line.unit_price

			updated_line = await self.uow.invoice_lines.update(line)
			
			# Обучаем AI контекст если изменилась категория
			if "tenant_usali_category_id" in changes:
				try:
					old_cat_id = changes["tenant_usali_category_id"]["old"]
					new_cat_id = changes["tenant_usali_category_id"]["new"]
					
					# Получаем или создаём AI контекст для tenant'а
					ai_context = await self.uow.tenant_ai_contexts.get_by_tenant_id(invoice.tenant_id)
					
					if not ai_context:
						# Создаём новый контекст если его нет
						ai_context = TenantAIContextDTO(
							tenant_id=invoice.tenant_id,
							category_rules={},
							known_vendors={},
							learned_patterns={},
							few_shot_examples=[],
						)
						logger.info(f"Creating new AI context for tenant {invoice.tenant_id}")
					
					# Обучаемся на этой правке
					ai_context = learn_from_correction(
						ai_context,
						correction_type="usali_category",
						old_value=old_cat_id,
						new_value=new_cat_id,
						item_description=line.description,
					)
					await self.uow.tenant_ai_contexts.create_or_update(ai_context)
					await self.uow.tenant_ai_contexts.increment_stats(invoice.tenant_id, corrections=1)
					logger.info(f"AI context updated: learned category mapping for '{line.description[:30]}' -> {new_cat_id}")
				except Exception as e:
					logger.warning(f"Failed to update AI context: {e}", exc_info=True)
			
			# Создаем событие с детальной историей изменений
			try:
				changed_fields = list(changes.keys())
				if changed_fields:
					description = f"Updated invoice line '{line.description}'. Changed: {', '.join(changed_fields)}"
				else:
					description = f"Updated invoice line '{line.description}' (no field changes detected)"
				
				event = InvoiceEventDTO(
					invoice_id=invoice_id,
					event_type=InvoiceEventTypeEnum.UPDATED,
					user_id=user.id,
					description=description,
					event_metadata={
						"action": "line_updated",
						"line_id": updated_line.id,
						"changes": changes,
						"changed_fields": changed_fields,
					},
				)
				await self.uow.invoice_events.add(event)
				logger.info(f"Invoice {invoice_id}: line {updated_line.id} updated with changes: {changed_fields}")
			except Exception as e:
				logger.error(f"Failed to create event for line update: {repr(e)}", exc_info=True)

			await self.uow.commit()
			return updated_line

	async def delete_invoice_line(
		self,
		invoice_id: int,
		line_id: int,
		user: UserResponse,
	) -> None:
		"""Удаляет строку invoice"""
		async with self.uow:
			# Получаем invoice для проверки доступа
			invoice = await self.uow.invoices.get(invoice_id)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Проверяем доступ пользователя к tenant invoice
			if not self.check_user_has_access_to_tenant(user, invoice.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Проверяем, что строка принадлежит этому invoice
			existing_line = await self.uow.invoice_lines.get(line_id)
			if not existing_line or existing_line.invoice_id != invoice_id:
				raise exceptions.InvoiceNotFoundError

			# Сохраняем данные удаляемой строки для истории
			deleted_line_data = {
				"description": existing_line.description,
				"quantity": str(existing_line.quantity),
				"unit_price": str(existing_line.unit_price),
				"total_amount": str(existing_line.total_amount),
				"vat_rate": str(existing_line.vat_rate) if existing_line.vat_rate else None,
				"referencia": existing_line.referencia,
				"discount": str(existing_line.discount) if existing_line.discount else None,
				"usali_category": existing_line.usali_category,
				"tenant_usali_category_id": existing_line.tenant_usali_category_id,
			}

			await self.uow.invoice_lines.delete(line_id)
			
			# Создаем событие с информацией об удалённой строке
			try:
				event = InvoiceEventDTO(
					invoice_id=invoice_id,
					event_type=InvoiceEventTypeEnum.UPDATED,
					user_id=user.id,
					description=f"Deleted invoice line: {existing_line.description}",
					event_metadata={
						"action": "line_deleted",
						"line_id": line_id,
						"deleted_line_data": deleted_line_data,
					},
				)
				await self.uow.invoice_events.add(event)
				logger.info(f"Invoice {invoice_id}: line {line_id} deleted (was: {existing_line.description})")
			except Exception as e:
				logger.error(f"Failed to create event for line deletion: {repr(e)}", exc_info=True)

			await self.uow.commit()

	async def get_invoice_change_history_for_prompt(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> str:
		"""
		Получает историю изменений инвойса в текстовом формате для использования в промпте LLM.
		
		Returns:
			Отформатированная строка с историей изменений
		"""
		events = await self.get_invoice_events(invoice_id, user)
		
		if not events:
			return "No change history available for this invoice."
		
		history_lines = ["### Invoice Change History ###\n"]
		
		for event in reversed(events):  # От старых к новым
			timestamp = event.created_at or "Unknown time"
			user_name = event.event_metadata.get("user_name", f"User #{event.user_id}") if event.event_metadata else f"User #{event.user_id}"
			
			history_lines.append(f"[{timestamp}] {user_name}:")
			history_lines.append(f"  Action: {event.event_type}")
			history_lines.append(f"  Description: {event.description}")
			
			if event.event_metadata:
				metadata = event.event_metadata
				
				# Обработка изменений полей
				if "changes" in metadata and metadata["changes"]:
					history_lines.append("  Changes:")
					for field, change in metadata["changes"].items():
						old_val = change.get("old", "N/A")
						new_val = change.get("new", "N/A")
						history_lines.append(f"    - {field}: '{old_val}' → '{new_val}'")
				
				# Обработка добавленных строк
				if metadata.get("action") == "line_added" and "line_data" in metadata:
					line_data = metadata["line_data"]
					history_lines.append(f"  Added line: {line_data.get('description', 'N/A')}")
					history_lines.append(f"    Qty: {line_data.get('quantity')}, Price: {line_data.get('unit_price')}, Total: {line_data.get('total_amount')}")
				
				# Обработка удалённых строк
				if metadata.get("action") == "line_deleted" and "deleted_line_data" in metadata:
					line_data = metadata["deleted_line_data"]
					history_lines.append(f"  Deleted line: {line_data.get('description', 'N/A')}")
					history_lines.append(f"    Was: Qty: {line_data.get('quantity')}, Price: {line_data.get('unit_price')}, Total: {line_data.get('total_amount')}")
			
			history_lines.append("")  # Пустая строка между событиями
		
		return "\n".join(history_lines)

	async def get_tenant_correction_history(
		self,
		tenant_id: int,
		limit: int = 50,
	) -> str:
		"""
		Получает историю ручных правок инвойсов в рамках tenant'а.
		Используется для обучения LLM на основе пользовательских корректировок.
		
		Args:
			tenant_id: ID tenant'а
			limit: Максимальное количество событий
		
		Returns:
			Отформатированная строка с историей правок для промпта
		"""
		async with self.uow:
			# Получаем все инвойсы tenant'а
			invoices = await self.uow.invoices.get_by_tenant_id(tenant_id)
			if not invoices:
				return ""
			
			invoice_ids = [inv.id for inv in invoices if inv.id]
			
			# Собираем события по всем инвойсам
			all_events = []
			for invoice_id in invoice_ids:
				events = await self.uow.invoice_events.get_by_invoice_id(invoice_id)
				# Фильтруем только события с изменениями (не UPLOADED)
				correction_events = [
					e for e in events 
					if e.event_metadata and e.event_metadata.get("changes")
				]
				all_events.extend(correction_events)
			
			if not all_events:
				return ""
			
			# Сортируем по времени (новые первые) и ограничиваем
			all_events = sorted(
				all_events, 
				key=lambda e: e.created_at or "", 
				reverse=True
			)[:limit]
			
			# Формируем текст для промпта
			history_lines = [
				"### User Correction History (Learn from these manual corrections) ###\n"
			]
			
			for event in all_events:
				metadata = event.event_metadata or {}
				changes = metadata.get("changes", {})
				action = metadata.get("action", "unknown")
				
				if action == "invoice_updated":
					history_lines.append(f"Invoice correction:")
					for field, change in changes.items():
						history_lines.append(
							f"  - Field '{field}' was corrected from '{change.get('old')}' to '{change.get('new')}'"
						)
				
				elif action == "line_updated":
					line_id = metadata.get("line_id")
					history_lines.append(f"Line item correction (line #{line_id}):")
					for field, change in changes.items():
						# Особый акцент на изменениях категорий
						if field in ["usali_category", "tenant_usali_category_id", "expense_account", "department"]:
							history_lines.append(
								f"  - CATEGORY CORRECTION: '{field}' changed from '{change.get('old')}' to '{change.get('new')}'"
							)
						else:
							history_lines.append(
								f"  - '{field}' corrected from '{change.get('old')}' to '{change.get('new')}'"
							)
				
				elif action == "line_added":
					line_data = metadata.get("line_data", {})
					history_lines.append(
						f"User manually added line: {line_data.get('description', 'N/A')} "
						f"with category: {line_data.get('usali_category', 'N/A')}"
					)
				
				elif action == "line_deleted":
					deleted_data = metadata.get("deleted_line_data", {})
					history_lines.append(
						f"User deleted incorrect line: {deleted_data.get('description', 'N/A')}"
					)
				
				history_lines.append("")
			
			return "\n".join(history_lines)

	async def get_invoice_with_history_context(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> dict:
		"""
		Получает полный контекст инвойса для промпта, включая:
		- Данные инвойса
		- Строки инвойса
		- Историю изменений
		
		Returns:
			Dict с полным контекстом для LLM
		"""
		invoice = await self.get_invoice(invoice_id, user)
		if not invoice:
			raise exceptions.InvoiceNotFoundError
		
		lines = await self.get_invoice_lines(invoice_id, user)
		change_history = await self.get_invoice_change_history_for_prompt(invoice_id, user)
		
		# Формируем контекст
		context = {
			"invoice": {
				"id": invoice.id,
				"supplier_name": invoice.supplier_name,
				"invoice_date": str(invoice.invoice_date),
				"total_amount": str(invoice.total_amount),
				"vat_amount": str(invoice.vat_amount) if invoice.vat_amount else None,
				"currency": invoice.currency,
				"status": invoice.status.value if hasattr(invoice.status, 'value') else str(invoice.status),
				"classification_confidence": str(invoice.classification_confidence) if invoice.classification_confidence else None,
				"ai_reasoning_summary": invoice.ai_reasoning_summary,
			},
			"lines": [
				{
					"id": line.id,
					"description": line.description,
					"quantity": str(line.quantity),
					"unit_price": str(line.unit_price),
					"total_amount": str(line.total_amount),
					"vat_rate": str(line.vat_rate) if line.vat_rate else None,
					"usali_category": line.usali_category,
					"tenant_usali_category_id": line.tenant_usali_category_id,
					"ai_confidence": str(line.ai_confidence) if line.ai_confidence else None,
				}
				for line in lines
			],
			"change_history": change_history,
		}
		
		return context

	async def get_linked_purchase_orders(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> list[dict]:
		"""Gets linked purchase orders for an invoice with access check and PO details"""
		from serving.purchase_order.service_layer.uow import SqlAlchemyUoW as POSqlAlchemyUoW
		
		async with self.uow:
			# Get invoice for access check
			invoice = await self.get_invoice(invoice_id=invoice_id, user=user)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Get links from purchase order side
			async with POSqlAlchemyUoW() as po_uow:
				links = await po_uow.purchase_order_invoices.get_by_invoice_id(invoice_id)
				logger.info(f"Found {len(links)} linked purchase orders for invoice {invoice_id}")
				
				# Load purchase order details
				result = []
				if links:
					for link in links:
						logger.info(f"Processing link {link.id}: PO {link.purchase_order_id} -> Invoice {link.invoice_id}")
						po = await po_uow.purchase_orders.get(link.purchase_order_id)
						if po:
							# Format PO number
							po_number = po.po_number
							
							result.append({
								"id": link.id,
								"purchase_order_id": link.purchase_order_id,
								"invoice_id": link.invoice_id,
								"match_percentage": link.match_percentage,
								"linked_date": link.linked_date,
								"po_number": po_number,
								"order_date": po.order_date,
								"total_amount": po.total_amount,
								"currency": po.currency or "EUR",
								"status": po.status.value if hasattr(po.status, 'value') else str(po.status),
							})
						else:
							logger.warning(f"Purchase order {link.purchase_order_id} not found for link {link.id}")
				
				logger.info(f"Returning {len(result)} purchase orders for invoice {invoice_id}")
				return result

	async def get_linked_contracts(
		self,
		invoice_id: int,
		user: UserResponse,
	) -> list[dict]:
		"""Gets linked contracts for an invoice with access check and contract details"""
		from serving.contract.service_layer.uow import SqlAlchemyUoW as ContractSqlAlchemyUoW
		
		async with self.uow:
			# Get invoice for access check
			invoice = await self.get_invoice(invoice_id=invoice_id, user=user)
			if not invoice:
				raise exceptions.InvoiceNotFoundError

			# Get links from contract side
			async with ContractSqlAlchemyUoW() as contract_uow:
				links = await contract_uow.contract_invoices.get_by_invoice_id(invoice_id)
				logger.info(f"Found {len(links)} linked contracts for invoice {invoice_id}")
				
				# Load contract details
				result = []
				if links:
					for link in links:
						logger.info(f"Processing link {link.id}: Contract {link.contract_id} -> Invoice {link.invoice_id}")
						contract = await contract_uow.contracts.get(link.contract_id)
						if contract:
							result.append({
								"id": link.id,
								"contract_id": link.contract_id,
								"invoice_id": link.invoice_id,
								"match_percentage": link.match_percentage,
								"linked_date": link.linked_date,
								"vendor": contract.vendor,
								"amount": str(contract.amount) if contract.amount is not None else "0",
								"billing_frequency": contract.billing_frequency.value if hasattr(contract.billing_frequency, 'value') else str(contract.billing_frequency),
								"status": contract.status.value if hasattr(contract.status, 'value') else str(contract.status),
								"contract_start_date": contract.contract_start_date,
								"contract_end_date": contract.contract_end_date,
							})
						else:
							logger.warning(f"Contract {link.contract_id} not found for link {link.id}")
				
				logger.info(f"Returning {len(result)} contracts for invoice {invoice_id}")
				return result

