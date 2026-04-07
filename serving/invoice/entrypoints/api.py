from typing import Annotated, List
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Query
from fastapi.responses import StreamingResponse
from datetime import date
import io

from serving.invoice.service_layer.manager import InvoiceManager
from serving.invoice.entrypoints import schemas
from serving.invoice.adapters.minio_client import MinIOClient
from serving.invoice.service_layer import exceptions
from serving.user.entrypoints.schemas import UserResponse
from serving.user.service_layer.manager import UserManager
from serving.logging_setup import get_logger

logger = get_logger()

router = APIRouter(prefix="/invoices")


@router.post("/upload", response_model=schemas.UploadInvoiceResponse)
async def upload_invoices(
	files: Annotated[List[UploadFile], File(...)],
	tenant_id: Annotated[int, Query(..., description="ID tenant, к которому привязан invoice")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.UploadInvoiceResponse:
	"""
	Загружает один или несколько PDF файлов счетов
	
	Принимает список файлов и tenant_id, загружает их в MinIO и создает записи в БД
	"""
	try:
		# Валидация файлов
		valid_files = []
		for file in files:
			if not file.filename:
				continue
			
			# Проверяем расширение файла
			file_ext = file.filename.lower().split(".")[-1]
			if file_ext not in ["pdf", "png", "jpg", "jpeg"]:
				raise HTTPException(
					status_code=400,
					detail=f"Неподдерживаемый формат файла: {file_ext}. Разрешены только PDF, PNG, JPG, JPEG",
				)
			
			# Проверяем размер файла (макс 10MB)
			file.file.seek(0, 2)  # Перемещаемся в конец файла
			file_size = file.file.tell()
			file.file.seek(0)  # Возвращаемся в начало
			
			if file_size > 10 * 1024 * 1024:  # 10MB
				raise HTTPException(
					status_code=400,
					detail=f"Файл {file.filename} слишком большой. Максимальный размер: 10MB",
				)
			
			valid_files.append(file)

		if not valid_files:
			raise HTTPException(status_code=400, detail="Не предоставлено ни одного валидного файла")

		# Загружаем файлы
		logger.info(f"[API] Calling upload_invoice_files: tenant_id={tenant_id}, user_id={current_user.id}, files_count={len(valid_files)}")
		invoice_id, file_urls = await invoice_manager.upload_invoice_files(
			files=valid_files,
			tenant_id=tenant_id,
			user=current_user,
		)
		logger.info(f"[API] upload_invoice_files returned: invoice_id={invoice_id}, file_urls_count={len(file_urls)}")

		return schemas.UploadInvoiceResponse(
			success=True,
			message=f"Успешно загружено {len(valid_files)} файл(ов)",
			invoice_id=invoice_id,
			file_url=file_urls[0] if file_urls else "",
		)

	except (HTTPException, exceptions.UserNotAuthorizedForTenantError, exceptions.TenantRequiredError):
		raise
	except Exception as e:
		logger.error("Error uploading invoices: {}", e, exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при загрузке файлов: {str(e)}")


@router.get("/stats", response_model=schemas.InvoiceStatsResponse)
async def get_invoice_stats(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.InvoiceStatsResponse:
	"""Получает статистику по инвойсам для dashboard"""
	try:
		# Получаем все инвойсы для tenant
		invoices = await invoice_manager.get_invoices_by_tenant(
			tenant_id=tenant_id,
			user=current_user,
		)
		
		# Подсчитываем статистику
		from serving.invoice.dto.schemas import InvoiceStatusEnum
		
		total_invoices = len(invoices)
		verified_invoices = sum(
			1 for inv in invoices 
			if inv.status in [InvoiceStatusEnum.APPROVED, InvoiceStatusEnum.PAID]
		)
		pending_review_invoices = sum(
			1 for inv in invoices 
			if inv.status in [InvoiceStatusEnum.NEW, InvoiceStatusEnum.REVIEW]
		)
		needing_attention_invoices = sum(
			1 for inv in invoices
			if inv.status == InvoiceStatusEnum.REVIEW and (
				inv.classification_confidence is None or
				(inv.classification_confidence is not None and float(str(inv.classification_confidence)) < 0.8)
			)
		)
		
		return schemas.InvoiceStatsResponse(
			total_invoices=total_invoices,
			verified_invoices=verified_invoices,
			pending_review_invoices=pending_review_invoices,
			needing_attention_invoices=needing_attention_invoices,
		)
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.error(f"Error getting invoice stats: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при получении статистики: {str(e)}")


@router.get("/available-months", response_model=List[schemas.AvailableMonthResponse])
async def get_available_months(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> List[schemas.AvailableMonthResponse]:
	"""Получает список месяцев, в которых есть инвойсы"""
	try:
		# Получаем все инвойсы для tenant
		invoices = await invoice_manager.get_invoices_by_tenant(
			tenant_id=tenant_id,
			user=current_user,
		)
		
		# Извлекаем уникальные месяцы из дат инвойсов
		from datetime import date
		
		months_set = set()
		for invoice in invoices:
			invoice_date = invoice.invoice_date
			# invoice_date уже является date объектом из DTO
			if isinstance(invoice_date, date):
				year_month = (invoice_date.year, invoice_date.month)
				months_set.add(year_month)
		
		# Преобразуем в список и сортируем по убыванию (новые сначала)
		months_list = sorted(months_set, key=lambda x: (x[0], x[1]), reverse=True)
		
		# Формируем ответ
		month_names = [
			"January", "February", "March", "April", "May", "June",
			"July", "August", "September", "October", "November", "December"
		]
		
		result = []
		for year, month in months_list:
			value = f"{year}-{month:02d}"
			label = f"{month_names[month - 1]} {year}"
			result.append(
				schemas.AvailableMonthResponse(
					year=year,
					month=month,
					value=value,
					label=label,
				)
			)
		
		return result
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.error(f"Error getting available months: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при получении доступных месяцев: {str(e)}")


@router.get("/", response_model=List[schemas.InvoiceResponse])
async def get_invoices(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> List[schemas.InvoiceResponse]:
	"""Получает все invoices для tenant"""
	try:
		invoices = await invoice_manager.get_invoices_by_tenant(
			tenant_id=tenant_id,
			user=current_user,
		)
		
		# Получаем файлы для каждого invoice
		from datetime import datetime
		result = []
		async with invoice_manager.uow:
			for invoice in invoices:
				files = await invoice_manager.uow.invoice_files.get_by_invoice_id(invoice.id or 0)
				result.append(
					schemas.InvoiceResponse(
						id=invoice.id or 0,
						supplier_name=invoice.supplier_name,
						invoice_date=invoice.invoice_date,
						total_amount=invoice.total_amount,
						vat_amount=invoice.vat_amount,
						currency=invoice.currency,
					status=invoice.status,
					usali_categories_summary=invoice.usali_categories_summary,
					classification_confidence=invoice.classification_confidence,
						ai_reasoning_summary=invoice.ai_reasoning_summary,
						uploaded_by=invoice.uploaded_by,
						tenant_id=invoice.tenant_id,
						created_at=datetime.now().isoformat(),
						updated_at=datetime.now().isoformat(),
						files=[
							schemas.InvoiceFileResponse(
								id=f.id or 0,
								invoice_id=f.invoice_id,
								file_url=f.file_url,
								file_type=f.file_type,
								source=f.source,
								created_at=datetime.now().isoformat(),
							)
							for f in files
						],
					)
				)
		return result
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.error(f"Error getting invoices: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при получении invoices: {str(e)}")


@router.get("/{invoice_id}", response_model=schemas.InvoiceResponse)
async def get_invoice(
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.InvoiceResponse:
	"""Получает invoice по ID с проверкой доступа к tenant"""
	try:
		invoice = await invoice_manager.get_invoice(
			invoice_id=invoice_id,
			user=current_user,
		)
		if not invoice:
			raise exceptions.InvoiceNotFoundError
		
		# Получаем файлы
		async with invoice_manager.uow:
			files = await invoice_manager.uow.invoice_files.get_by_invoice_id(invoice_id)
		
		# Конвертируем в response
		from datetime import datetime
		return schemas.InvoiceResponse(
			id=invoice.id or 0,
			supplier_name=invoice.supplier_name,
			invoice_date=invoice.invoice_date,
			total_amount=invoice.total_amount,
			vat_amount=invoice.vat_amount,
			currency=invoice.currency,
			status=invoice.status,
			usali_categories_summary=invoice.usali_categories_summary,
			classification_confidence=invoice.classification_confidence,
			ai_reasoning_summary=invoice.ai_reasoning_summary,
			uploaded_by=invoice.uploaded_by,
			tenant_id=invoice.tenant_id,
			created_at=datetime.now().isoformat(),
			updated_at=datetime.now().isoformat(),
			files=[
				schemas.InvoiceFileResponse(
					id=f.id or 0,
					invoice_id=f.invoice_id,
					file_url=f.file_url,
					file_type=f.file_type,
					source=f.source,
					created_at=datetime.now().isoformat(),
				)
				for f in files
			],
		)
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error getting invoice: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при получении invoice: {str(e)}")


@router.put("/{invoice_id}", response_model=schemas.InvoiceResponse)
async def update_invoice(
	invoice_id: int,
	invoice_request: schemas.UpdateInvoiceRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.InvoiceResponse:
	"""Обновляет invoice"""
	try:
		from serving.invoice.dto.schemas import InvoiceDTO
		
		# Получаем существующий invoice для проверки доступа
		existing_invoice = await invoice_manager.get_invoice(
			invoice_id=invoice_id,
			user=current_user,
		)
		if not existing_invoice:
			raise exceptions.InvoiceNotFoundError
		
		# Вычисляем total_amount если не указан явно
		# Формула: total_amount = amount + vat_amount
		# Если total_amount не передан, вычисляем его из amount и vat_amount
		from decimal import Decimal
		calculated_total = invoice_request.total_amount
		if calculated_total is None or calculated_total == 0:
			# Если total_amount не указан, вычисляем: amount + vat_amount
			# Но в запросе нет поля amount, только total_amount
			# Поэтому используем переданный total_amount или вычисляем из существующего invoice
			amount_without_vat = existing_invoice.total_amount - (existing_invoice.vat_amount or Decimal("0"))
			if invoice_request.vat_amount:
				calculated_total = amount_without_vat + invoice_request.vat_amount
			else:
				calculated_total = existing_invoice.total_amount
		
		# Создаем DTO для обновления
		invoice_dto = InvoiceDTO(
			id=invoice_id,
			supplier_name=invoice_request.supplier_name,
			invoice_date=invoice_request.invoice_date,
			total_amount=calculated_total,
			vat_amount=invoice_request.vat_amount,
			currency=invoice_request.currency,
			tenant_id=existing_invoice.tenant_id,
			uploaded_by=existing_invoice.uploaded_by,
			status=existing_invoice.status,
			usali_categories_summary=existing_invoice.usali_categories_summary,
			classification_confidence=existing_invoice.classification_confidence,
			ai_reasoning_summary=existing_invoice.ai_reasoning_summary,
		)
		
		updated_invoice = await invoice_manager.update_invoice(
			invoice_id=invoice_id,
			invoice=invoice_dto,
			user=current_user,
		)
		
		# Получаем файлы
		async with invoice_manager.uow:
			files = await invoice_manager.uow.invoice_files.get_by_invoice_id(invoice_id)
		
		# Конвертируем в response
		from datetime import datetime
		return schemas.InvoiceResponse(
			id=updated_invoice.id or 0,
			supplier_name=updated_invoice.supplier_name,
			invoice_date=updated_invoice.invoice_date,
			total_amount=updated_invoice.total_amount,
			vat_amount=updated_invoice.vat_amount,
			currency=updated_invoice.currency,
			status=updated_invoice.status,
			usali_categories_summary=updated_invoice.usali_categories_summary,
			classification_confidence=updated_invoice.classification_confidence,
			ai_reasoning_summary=updated_invoice.ai_reasoning_summary,
			uploaded_by=updated_invoice.uploaded_by,
			tenant_id=updated_invoice.tenant_id,
			created_at=datetime.now().isoformat(),
			updated_at=datetime.now().isoformat(),
			files=[
				schemas.InvoiceFileResponse(
					id=f.id or 0,
					invoice_id=f.invoice_id,
					file_url=f.file_url,
					file_type=f.file_type,
					source=f.source,
					created_at=datetime.now().isoformat(),
				)
				for f in files
			],
		)
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error updating invoice: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при обновлении invoice: {str(e)}")


@router.patch("/{invoice_id}/status", response_model=schemas.InvoiceResponse)
async def update_invoice_status(
	invoice_id: int,
	status_request: schemas.UpdateInvoiceStatusRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.InvoiceResponse:
	"""Обновляет статус invoice"""
	try:
		from serving.invoice.dto.schemas import InvoiceStatusEnum
		
		# Валидируем новый статус
		try:
			new_status = InvoiceStatusEnum(status_request.status)
		except ValueError:
			raise HTTPException(status_code=400, detail=f"Invalid status: {status_request.status}")
		
		# Обновляем статус
		updated_invoice = await invoice_manager.update_invoice_status(
			invoice_id=invoice_id,
			new_status=new_status,
			user=current_user,
		)
		
		# Получаем файлы
		async with invoice_manager.uow:
			files = await invoice_manager.uow.invoice_files.get_by_invoice_id(invoice_id)
		
		# Конвертируем в response
		from datetime import datetime
		return schemas.InvoiceResponse(
			id=updated_invoice.id or 0,
			supplier_name=updated_invoice.supplier_name,
			invoice_date=updated_invoice.invoice_date,
			total_amount=updated_invoice.total_amount,
			vat_amount=updated_invoice.vat_amount,
			currency=updated_invoice.currency,
			status=updated_invoice.status,
			usali_categories_summary=updated_invoice.usali_categories_summary,
			classification_confidence=updated_invoice.classification_confidence,
			ai_reasoning_summary=updated_invoice.ai_reasoning_summary,
			uploaded_by=updated_invoice.uploaded_by,
			tenant_id=updated_invoice.tenant_id,
			created_at=datetime.now().isoformat(),
			updated_at=datetime.now().isoformat(),
			files=[
				schemas.InvoiceFileResponse(
					id=f.id or 0,
					invoice_id=f.invoice_id,
					file_url=f.file_url,
					file_type=f.file_type,
					source=f.source,
					created_at=datetime.now().isoformat(),
				)
				for f in files
			],
		)
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except HTTPException:
		raise
	except Exception as e:
		logger.error(f"Error updating invoice status: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при обновлении статуса invoice: {str(e)}")


@router.delete("/{invoice_id}")
async def delete_invoice(
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> dict[str, str]:
	"""Удаляет invoice по ID с проверкой доступа к tenant"""
	try:
		await invoice_manager.delete_invoice(
			invoice_id=invoice_id,
			user=current_user,
		)
		return {"message": "Invoice deleted successfully"}
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error deleting invoice: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при удалении invoice: {str(e)}")


@router.get("/files/{file_path:path}")
async def get_invoice_file(
	file_path: str,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
	minio_client: MinIOClient = Depends(lambda: MinIOClient()),
) -> StreamingResponse:
	"""
	Получает файл из MinIO по пути
	
	Args:
		file_path: Путь к файлу в формате tenant_id/year/month/filename.pdf
	"""
	try:
		# Извлекаем tenant_id из пути (первая часть пути)
		path_parts = file_path.split("/")
		if not path_parts:
			raise HTTPException(status_code=400, detail="Invalid file path")
		
		try:
			tenant_id = int(path_parts[0])
		except ValueError:
			raise HTTPException(status_code=400, detail="Invalid tenant ID in file path")
		
		# Проверяем доступ пользователя к tenant
		if not invoice_manager.check_user_has_access_to_tenant(current_user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError
		
		# Получаем файл из MinIO
		file_data = await minio_client.get_file(file_path)
		
		# Определяем content type по расширению
		content_type = "application/pdf"
		if file_path.lower().endswith((".png", ".jpg", ".jpeg")):
			content_type = "image/jpeg" if file_path.lower().endswith(".jpg") else "image/png"
		
		return StreamingResponse(
			io.BytesIO(file_data),
			media_type=content_type,
			headers={
				"Content-Disposition": f'inline; filename="{file_path.split("/")[-1]}"',
			},
		)
	except (HTTPException, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error getting file {file_path}: {e}", exc_info=True)
		raise HTTPException(status_code=404, detail="File not found")


@router.get("/{invoice_id}/events", response_model=List[schemas.InvoiceEventResponse])
async def get_invoice_events(
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> List[schemas.InvoiceEventResponse]:
	"""Получает события для invoice"""
	try:
		logger.info(f"API: Getting events for invoice {invoice_id}")
		events = await invoice_manager.get_invoice_events(
			invoice_id=invoice_id,
			user=current_user,
		)
		
		logger.info(f"API: Returning {len(events)} events for invoice {invoice_id}")
		# Конвертируем в response
		result = [
			schemas.InvoiceEventResponse(
				id=event.id or 0,
				invoice_id=event.invoice_id,
				event_type=event.event_type,
				user_id=event.user_id,
				user_name=event.event_metadata.get("user_name") if event.event_metadata else None,
				description=event.description,
				event_metadata=event.event_metadata,
				created_at=event.created_at or "",
			)
			for event in events
		]
		logger.info(f"API: Converted {len(result)} events to response for invoice {invoice_id}")
		return result
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error getting invoice events: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при получении событий: {str(e)}")


@router.get("/{invoice_id}/lines", response_model=List[schemas.InvoiceLineResponse])
async def get_invoice_lines(
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> List[schemas.InvoiceLineResponse]:
	"""Получает строки invoice"""
	try:
		from serving.invoice.adapters.orm import InvoiceLine
		from sqlalchemy import select
		from sqlalchemy.orm import selectinload
		
		# Получаем invoice для проверки доступа
		invoice = await invoice_manager.get_invoice(invoice_id=invoice_id, user=current_user)
		
		# Получаем lines с загруженным relationship в рамках одной сессии
		async with invoice_manager.uow:
			query = (
				select(InvoiceLine)
				.where(InvoiceLine.invoice_id == invoice_id)
				.options(selectinload(InvoiceLine.tenant_usali_category))
				.order_by(InvoiceLine.id)
			)
			result = await invoice_manager.uow.session.execute(query)
			line_objs = result.scalars().all()
			
			# Преобразуем в response с данными категории ВНУТРИ сессии
			responses = []
			for line_obj in line_objs:
				# Доступ к relationship должен быть внутри сессии
				category = line_obj.tenant_usali_category
				responses.append(
					schemas.InvoiceLineResponse(
						id=line_obj.id or 0,
						invoice_id=line_obj.invoice_id,
						description=line_obj.description,
						quantity=line_obj.quantity,
						unit_price=line_obj.unit_price,
						total_amount=line_obj.total_amount,
						vat_rate=line_obj.vat_rate,
						referencia=line_obj.referencia,
						discount=line_obj.discount,
						usali_category=line_obj.usali_category,
						expense_account=line_obj.expense_account,
						department=line_obj.department,
						tenant_usali_category_id=line_obj.tenant_usali_category_id,
						tenant_usali_category_name=category.expense_name if category else None,
						tenant_usali_category_category=category.category if category else None,
						ai_confidence=line_obj.ai_confidence,
						ai_reasoning=line_obj.ai_reasoning,
					)
				)
		
		return responses
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error getting invoice lines: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при получении строк: {str(e)}")


@router.post("/{invoice_id}/lines", response_model=schemas.InvoiceLineResponse)
async def create_invoice_line(
	invoice_id: int,
	line_request: schemas.CreateInvoiceLineRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.InvoiceLineResponse:
	"""Добавляет строку к invoice"""
	try:
		from serving.invoice.dto.schemas import InvoiceLineDTO
		
		line_dto = InvoiceLineDTO(
			invoice_id=invoice_id,
			description=line_request.description,
			quantity=line_request.quantity,
			unit_price=line_request.unit_price,
			total_amount=line_request.total_amount,
			vat_rate=line_request.vat_rate,
			referencia=line_request.referencia,
			discount=line_request.discount,
			usali_category=line_request.usali_category,
			expense_account=line_request.expense_account,
			department=line_request.department,
			tenant_usali_category_id=line_request.tenant_usali_category_id,
			ai_confidence=line_request.ai_confidence,
			ai_reasoning=line_request.ai_reasoning,
		)
		
		created_line = await invoice_manager.add_invoice_line(
			invoice_id=invoice_id,
			line=line_dto,
			user=current_user,
		)
		
		# Получаем созданную строку с загруженной категорией в рамках сессии
		from serving.invoice.adapters.orm import InvoiceLine
		from sqlalchemy import select
		from sqlalchemy.orm import selectinload
		
		async with invoice_manager.uow:
			query = (
				select(InvoiceLine)
				.where(InvoiceLine.id == created_line.id)
				.options(selectinload(InvoiceLine.tenant_usali_category))
			)
			result = await invoice_manager.uow.session.execute(query)
			line_obj = result.scalar_one_or_none()
			
			# Доступ к relationship должен быть внутри сессии
			category = line_obj.tenant_usali_category if line_obj else None
			
			return schemas.InvoiceLineResponse(
				id=created_line.id or 0,
				invoice_id=created_line.invoice_id,
				description=created_line.description,
				quantity=created_line.quantity,
				unit_price=created_line.unit_price,
				total_amount=created_line.total_amount,
				vat_rate=created_line.vat_rate,
				referencia=created_line.referencia,
				discount=created_line.discount,
				usali_category=created_line.usali_category,
				expense_account=created_line.expense_account,
				department=created_line.department,
				tenant_usali_category_id=created_line.tenant_usali_category_id,
				tenant_usali_category_name=category.expense_name if category else None,
				tenant_usali_category_category=category.category if category else None,
				ai_confidence=created_line.ai_confidence,
				ai_reasoning=created_line.ai_reasoning,
			)
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error creating invoice line: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при создании строки: {str(e)}")


@router.put("/{invoice_id}/lines/{line_id}", response_model=schemas.InvoiceLineResponse)
async def update_invoice_line(
	invoice_id: int,
	line_id: int,
	line_request: schemas.UpdateInvoiceLineRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> schemas.InvoiceLineResponse:
	"""Обновляет строку invoice"""
	try:
		from serving.invoice.dto.schemas import InvoiceLineDTO
		
		if line_request.id != line_id:
			raise HTTPException(status_code=400, detail="Line ID mismatch")
		
		line_dto = InvoiceLineDTO(
			id=line_id,
			invoice_id=invoice_id,
			description=line_request.description,
			quantity=line_request.quantity,
			unit_price=line_request.unit_price,
			total_amount=line_request.total_amount,
			vat_rate=line_request.vat_rate,
			referencia=line_request.referencia,
			discount=line_request.discount,
			usali_category=line_request.usali_category,
			expense_account=line_request.expense_account,
			department=line_request.department,
			tenant_usali_category_id=line_request.tenant_usali_category_id,
			ai_confidence=line_request.ai_confidence,
			ai_reasoning=line_request.ai_reasoning,
		)
		
		updated_line = await invoice_manager.update_invoice_line(
			invoice_id=invoice_id,
			line=line_dto,
			user=current_user,
		)
		
		# Получаем обновленную строку с загруженной категорией в рамках сессии
		from serving.invoice.adapters.orm import InvoiceLine
		from sqlalchemy import select
		from sqlalchemy.orm import selectinload
		
		async with invoice_manager.uow:
			query = (
				select(InvoiceLine)
				.where(InvoiceLine.id == updated_line.id)
				.options(selectinload(InvoiceLine.tenant_usali_category))
			)
			result = await invoice_manager.uow.session.execute(query)
			line_obj = result.scalar_one_or_none()
			
			# Доступ к relationship должен быть внутри сессии
			category = line_obj.tenant_usali_category if line_obj else None
			
			return schemas.InvoiceLineResponse(
				id=updated_line.id or 0,
				invoice_id=updated_line.invoice_id,
				description=updated_line.description,
				quantity=updated_line.quantity,
				unit_price=updated_line.unit_price,
				total_amount=updated_line.total_amount,
				vat_rate=updated_line.vat_rate,
				referencia=updated_line.referencia,
				discount=updated_line.discount,
				usali_category=updated_line.usali_category,
				expense_account=updated_line.expense_account,
				department=updated_line.department,
				tenant_usali_category_id=updated_line.tenant_usali_category_id,
				tenant_usali_category_name=category.expense_name if category else None,
				tenant_usali_category_category=category.category if category else None,
				ai_confidence=updated_line.ai_confidence,
				ai_reasoning=updated_line.ai_reasoning,
			)
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error updating invoice line: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при обновлении строки: {str(e)}")


@router.delete("/{invoice_id}/lines/{line_id}")
async def delete_invoice_line(
	invoice_id: int,
	line_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> dict:
	"""Удаляет строку invoice"""
	try:
		await invoice_manager.delete_invoice_line(
			invoice_id=invoice_id,
			line_id=line_id,
			user=current_user,
		)
		return {"success": True, "message": "Invoice line deleted successfully"}
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error(f"Error deleting invoice line: {e}", exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при удалении строки: {str(e)}")


@router.get("/{invoice_id}/linked-purchase-orders", response_model=List[schemas.InvoiceLinkedPurchaseOrderResponse])
async def get_linked_purchase_orders(
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> List[schemas.InvoiceLinkedPurchaseOrderResponse]:
	"""Gets all linked purchase orders for an invoice"""
	try:
		links = await invoice_manager.get_linked_purchase_orders(
			invoice_id=invoice_id,
			user=current_user,
		)
		return [
			schemas.InvoiceLinkedPurchaseOrderResponse(
				id=link["id"],
				purchase_order_id=link["purchase_order_id"],
				invoice_id=link["invoice_id"],
				match_percentage=link["match_percentage"],
				linked_date=link["linked_date"].isoformat() if hasattr(link["linked_date"], 'isoformat') else str(link["linked_date"]),
				po_number=link["po_number"],
				order_date=link["order_date"] if isinstance(link["order_date"], date) else date.fromisoformat(str(link["order_date"])),
				total_amount=link["total_amount"],
				currency=link["currency"],
				status=link["status"],
			)
			for link in links
		]
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting linked purchase orders")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении связанных purchase orders: {str(e)}")


@router.get("/{invoice_id}/linked-contracts", response_model=List[schemas.InvoiceLinkedContractResponse])
async def get_linked_contracts(
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	invoice_manager: InvoiceManager = Depends(InvoiceManager),
) -> List[schemas.InvoiceLinkedContractResponse]:
	"""Gets all linked contracts for an invoice"""
	try:
		links = await invoice_manager.get_linked_contracts(
			invoice_id=invoice_id,
			user=current_user,
		)
		return [
			schemas.InvoiceLinkedContractResponse(
				id=link["id"],
				contract_id=link["contract_id"],
				invoice_id=link["invoice_id"],
				match_percentage=link["match_percentage"],
				linked_date=link["linked_date"].isoformat() if hasattr(link["linked_date"], 'isoformat') else str(link["linked_date"]),
				vendor=link["vendor"],
				amount=link["amount"],
				billing_frequency=link["billing_frequency"],
				status=link["status"],
				contract_start_date=link["contract_start_date"] if isinstance(link["contract_start_date"], date) else date.fromisoformat(str(link["contract_start_date"])),
				contract_end_date=link["contract_end_date"] if isinstance(link["contract_end_date"], date) else date.fromisoformat(str(link["contract_end_date"])),
			)
			for link in links
		]
	except (exceptions.InvoiceNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting linked contracts")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении связанных contracts: {str(e)}")

