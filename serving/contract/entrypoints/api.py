from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, Query, File, UploadFile
from fastapi.responses import StreamingResponse
from datetime import datetime, date

from serving.contract.service_layer.manager import ContractManager
from serving.contract.entrypoints import schemas
from serving.contract.service_layer import exceptions
from serving.contract.dto.schemas import ContractDTO, ContractStatusEnum
from serving.user.entrypoints.schemas import UserResponse
from serving.user.service_layer.manager import UserManager
from serving.invoice.adapters.minio_client import MinIOClient
from serving.logging_setup import get_logger

logger = get_logger()

router = APIRouter(prefix="/contracts")


@router.post("/upload", response_model=schemas.UploadContractResponse)
async def upload_contracts(
	files: Annotated[List[UploadFile], File(...)],
	tenant_id: Annotated[int, Query(..., description="ID tenant, к которому привязан contract")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.UploadContractResponse:
	"""
	Загружает один или несколько PDF файлов контрактов
	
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
		logger.info(f"[API] Calling upload_contract_files: tenant_id={tenant_id}, user_id={current_user.id}, files_count={len(valid_files)}")
		contract_id, file_urls = await contract_manager.upload_contract_files(
			files=valid_files,
			tenant_id=tenant_id,
			user=current_user,
		)
		logger.info(f"[API] upload_contract_files returned: contract_id={contract_id}, file_urls_count={len(file_urls)}")

		return schemas.UploadContractResponse(
			success=True,
			message=f"Успешно загружено {len(valid_files)} файл(ов)",
			contract_id=contract_id,
			file_url=file_urls[0] if file_urls else "",
		)

	except (HTTPException, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.error("Error uploading contracts: {}", e, exc_info=True)
		raise HTTPException(status_code=500, detail=f"Ошибка при загрузке файлов: {str(e)}")


@router.post("", response_model=schemas.ContractResponse)
async def create_contract(
	contract_request: schemas.CreateContractRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant, к которому привязан contract")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractResponse:
	"""Creates a new contract"""
	try:
		# Validate vendor is required
		if not contract_request.vendor or not contract_request.vendor.strip():
			raise HTTPException(
				status_code=400,
				detail="Vendor is required and cannot be empty"
			)
		
		# Handle status - use provided status or default to PENDING_FOR_APPROVAL
		status = contract_request.status
		if status is None:
			status = ContractStatusEnum.PENDING_FOR_APPROVAL
		
		contract_dto = ContractDTO(
			vendor=contract_request.vendor,
			tax_id=contract_request.tax_id,
			billing_frequency=contract_request.billing_frequency,
			billing_interval_months=contract_request.billing_interval_months,
			amount=contract_request.amount,
			subscription_payment=contract_request.subscription_payment,
			additional_payments=contract_request.additional_payments,
			contract_term=contract_request.contract_term,
			contract_description=contract_request.contract_description,
			department=contract_request.department,
			tax_rate=contract_request.tax_rate,
			tax_treatment=contract_request.tax_treatment,
			payment_terms=contract_request.payment_terms,
			contact_name=contract_request.contact_name,
			contact_email=contract_request.contact_email,
			vendor_address=contract_request.vendor_address,
			status=status,
			tenant_id=tenant_id,
			contract_start_date=contract_request.contract_start_date,
			contract_end_date=contract_request.contract_end_date,
		)

		created_contract = await contract_manager.create_contract(
			contract=contract_dto,
			user=current_user,
		)

		return schemas.ContractResponse(
			id=created_contract.id or 0,
			vendor=created_contract.vendor,
			tax_id=created_contract.tax_id,
			billing_frequency=created_contract.billing_frequency,
			billing_interval_months=created_contract.billing_interval_months,
			amount=created_contract.amount,
			subscription_payment=created_contract.subscription_payment,
			additional_payments=created_contract.additional_payments,
			contract_term=created_contract.contract_term,
			contract_description=created_contract.contract_description,
			department=created_contract.department,
			tax_rate=created_contract.tax_rate,
			tax_treatment=created_contract.tax_treatment,
			payment_terms=created_contract.payment_terms,
			contact_name=created_contract.contact_name,
			contact_email=created_contract.contact_email,
			vendor_address=created_contract.vendor_address,
			status=created_contract.status,
			tenant_id=created_contract.tenant_id,
			created_by=created_contract.created_by,
			updated_by=created_contract.updated_by,
			created_at=created_contract.created_at.isoformat() if created_contract.created_at else datetime.now().isoformat(),
			updated_at=created_contract.updated_at.isoformat() if created_contract.updated_at else datetime.now().isoformat(),
			contract_start_date=created_contract.contract_start_date,
			contract_end_date=created_contract.contract_end_date,
		)
	except (exceptions.UserNotAuthorizedForTenantError, exceptions.ContractNotFoundError):
		raise
	except Exception as e:
		logger.exception("Error creating contract")
		raise HTTPException(status_code=500, detail=f"Ошибка при создании contract: {str(e)}")


@router.get("", response_model=List[schemas.ContractResponse])
async def get_contracts(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> List[schemas.ContractResponse]:
	"""Gets all contracts for tenant"""
	try:
		contracts = await contract_manager.get_contracts_by_tenant(
			tenant_id=tenant_id,
			user=current_user,
		)

		result = []
		for contract in contracts:
			result.append(
				schemas.ContractResponse(
					id=contract.id or 0,
					vendor=contract.vendor,
					tax_id=contract.tax_id,
					billing_frequency=contract.billing_frequency,
					billing_interval_months=contract.billing_interval_months,
					amount=contract.amount,
					subscription_payment=contract.subscription_payment,
					additional_payments=contract.additional_payments,
					contract_term=contract.contract_term,
					contract_description=contract.contract_description,
					department=contract.department,
					tax_rate=contract.tax_rate,
					tax_treatment=contract.tax_treatment,
					payment_terms=contract.payment_terms,
					contact_name=contract.contact_name,
					contact_email=contract.contact_email,
					vendor_address=contract.vendor_address,
					status=contract.status,
					tenant_id=contract.tenant_id,
					created_by=contract.created_by,
					updated_by=contract.updated_by,
					created_at=contract.created_at.isoformat() if contract.created_at else datetime.now().isoformat(),
					updated_at=contract.updated_at.isoformat() if contract.updated_at else datetime.now().isoformat(),
					contract_start_date=contract.contract_start_date,
					contract_end_date=contract.contract_end_date,
				)
			)
		return result
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.exception("Error getting contracts")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении contracts: {str(e)}")


@router.get("/{contract_id}", response_model=schemas.ContractResponse)
async def get_contract(
	contract_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractResponse:
	"""Gets contract by ID"""
	try:
		contract = await contract_manager.get_contract(
			contract_id=contract_id,
			user=current_user,
		)
		if not contract:
			raise exceptions.ContractNotFoundError

		return schemas.ContractResponse(
			id=contract.id or 0,
			vendor=contract.vendor,
			tax_id=contract.tax_id,
			billing_frequency=contract.billing_frequency,
			billing_interval_months=contract.billing_interval_months,
			amount=contract.amount,
			subscription_payment=contract.subscription_payment,
			additional_payments=contract.additional_payments,
			contract_term=contract.contract_term,
			contract_description=contract.contract_description,
			department=contract.department,
			tax_rate=contract.tax_rate,
			tax_treatment=contract.tax_treatment,
			payment_terms=contract.payment_terms,
			contact_name=contract.contact_name,
			contact_email=contract.contact_email,
			vendor_address=contract.vendor_address,
			status=contract.status,
			tenant_id=contract.tenant_id,
			created_by=contract.created_by,
			updated_by=contract.updated_by,
			created_at=contract.created_at.isoformat() if contract.created_at else datetime.now().isoformat(),
			updated_at=contract.updated_at.isoformat() if contract.updated_at else datetime.now().isoformat(),
			contract_start_date=contract.contract_start_date,
			contract_end_date=contract.contract_end_date,
		)
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting contract")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении contract: {str(e)}")


@router.put("/{contract_id}", response_model=schemas.ContractResponse)
async def update_contract(
	contract_id: int,
	contract_request: schemas.UpdateContractRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractResponse:
	"""Updates contract"""
	try:
		# Get existing contract to preserve fields
		existing_contract = await contract_manager.get_contract(
			contract_id=contract_id,
			user=current_user,
		)
		if not existing_contract:
			raise exceptions.ContractNotFoundError
		
		# Create DTO with updated fields
		contract_dto = ContractDTO(
			id=contract_id,
			vendor=contract_request.vendor if contract_request.vendor is not None else existing_contract.vendor,
			tax_id=contract_request.tax_id if contract_request.tax_id is not None else existing_contract.tax_id,
			billing_frequency=contract_request.billing_frequency if contract_request.billing_frequency is not None else existing_contract.billing_frequency,
			billing_interval_months=contract_request.billing_interval_months if contract_request.billing_interval_months is not None else existing_contract.billing_interval_months,
			amount=contract_request.amount if contract_request.amount is not None else existing_contract.amount,
			subscription_payment=contract_request.subscription_payment if contract_request.subscription_payment is not None else existing_contract.subscription_payment,
			additional_payments=contract_request.additional_payments if contract_request.additional_payments is not None else existing_contract.additional_payments,
			contract_term=contract_request.contract_term if contract_request.contract_term is not None else existing_contract.contract_term,
			contract_description=contract_request.contract_description if contract_request.contract_description is not None else existing_contract.contract_description,
			department=contract_request.department if contract_request.department is not None else existing_contract.department,
			tax_rate=contract_request.tax_rate if contract_request.tax_rate is not None else existing_contract.tax_rate,
			tax_treatment=contract_request.tax_treatment if contract_request.tax_treatment is not None else existing_contract.tax_treatment,
			payment_terms=contract_request.payment_terms if contract_request.payment_terms is not None else existing_contract.payment_terms,
			contact_name=contract_request.contact_name if contract_request.contact_name is not None else existing_contract.contact_name,
			contact_email=contract_request.contact_email if contract_request.contact_email is not None else existing_contract.contact_email,
			vendor_address=contract_request.vendor_address if contract_request.vendor_address is not None else existing_contract.vendor_address,
			status=contract_request.status if contract_request.status is not None else existing_contract.status,
			tenant_id=existing_contract.tenant_id,
			created_by=existing_contract.created_by,
			updated_by=current_user.id,
			created_at=existing_contract.created_at,
			contract_start_date=contract_request.contract_start_date if contract_request.contract_start_date is not None else existing_contract.contract_start_date,
			contract_end_date=contract_request.contract_end_date if contract_request.contract_end_date is not None else existing_contract.contract_end_date,
		)

		updated_contract = await contract_manager.update_contract(
			contract_id=contract_id,
			contract=contract_dto,
			user=current_user,
		)

		return schemas.ContractResponse(
			id=updated_contract.id or 0,
			vendor=updated_contract.vendor,
			tax_id=updated_contract.tax_id,
			billing_frequency=updated_contract.billing_frequency,
			billing_interval_months=updated_contract.billing_interval_months,
			amount=updated_contract.amount,
			subscription_payment=updated_contract.subscription_payment,
			additional_payments=updated_contract.additional_payments,
			contract_term=updated_contract.contract_term,
			contract_description=updated_contract.contract_description,
			department=updated_contract.department,
			tax_rate=updated_contract.tax_rate,
			tax_treatment=updated_contract.tax_treatment,
			payment_terms=updated_contract.payment_terms,
			contact_name=updated_contract.contact_name,
			contact_email=updated_contract.contact_email,
			vendor_address=updated_contract.vendor_address,
			status=updated_contract.status,
			tenant_id=updated_contract.tenant_id,
			created_by=updated_contract.created_by,
			updated_by=updated_contract.updated_by,
			created_at=updated_contract.created_at.isoformat() if updated_contract.created_at else datetime.now().isoformat(),
			updated_at=updated_contract.updated_at.isoformat() if updated_contract.updated_at else datetime.now().isoformat(),
			contract_start_date=updated_contract.contract_start_date,
			contract_end_date=updated_contract.contract_end_date,
		)
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error updating contract")
		raise HTTPException(status_code=500, detail=f"Ошибка при обновлении contract: {str(e)}")


@router.post("/{contract_id}/approve", response_model=schemas.ContractResponse)
async def approve_contract(
	contract_id: int,
	request: schemas.ApproveRejectContractRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractResponse:
	"""Approves a contract - only ADMIN or FINANCE_MANAGER can approve"""
	try:
		approved_contract = await contract_manager.approve_contract(
			contract_id=contract_id,
			user=current_user,
			comment=request.comment,
		)

		return schemas.ContractResponse(
			id=approved_contract.id or 0,
			vendor=approved_contract.vendor,
			tax_id=approved_contract.tax_id,
			billing_frequency=approved_contract.billing_frequency,
			billing_interval_months=approved_contract.billing_interval_months,
			amount=approved_contract.amount,
			subscription_payment=approved_contract.subscription_payment,
			additional_payments=approved_contract.additional_payments,
			contract_term=approved_contract.contract_term,
			contract_description=approved_contract.contract_description,
			department=approved_contract.department,
			tax_rate=approved_contract.tax_rate,
			tax_treatment=approved_contract.tax_treatment,
			payment_terms=approved_contract.payment_terms,
			contact_name=approved_contract.contact_name,
			contact_email=approved_contract.contact_email,
			vendor_address=approved_contract.vendor_address,
			status=approved_contract.status,
			tenant_id=approved_contract.tenant_id,
			created_by=approved_contract.created_by,
			updated_by=approved_contract.updated_by,
			created_at=approved_contract.created_at.isoformat() if approved_contract.created_at else datetime.now().isoformat(),
			updated_at=approved_contract.updated_at.isoformat() if approved_contract.updated_at else datetime.now().isoformat(),
			contract_start_date=approved_contract.contract_start_date,
			contract_end_date=approved_contract.contract_end_date,
		)
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except ValueError as e:
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception("Error approving contract")
		raise HTTPException(status_code=500, detail=f"Ошибка при одобрении contract: {str(e)}")


@router.post("/{contract_id}/reject", response_model=schemas.ContractResponse)
async def reject_contract(
	contract_id: int,
	request: schemas.ApproveRejectContractRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractResponse:
	"""Rejects a contract - only ADMIN or FINANCE_MANAGER can reject"""
	try:
		rejected_contract = await contract_manager.reject_contract(
			contract_id=contract_id,
			user=current_user,
			comment=request.comment,
		)

		return schemas.ContractResponse(
			id=rejected_contract.id or 0,
			vendor=rejected_contract.vendor,
			tax_id=rejected_contract.tax_id,
			billing_frequency=rejected_contract.billing_frequency,
			billing_interval_months=rejected_contract.billing_interval_months,
			amount=rejected_contract.amount,
			subscription_payment=rejected_contract.subscription_payment,
			additional_payments=rejected_contract.additional_payments,
			contract_term=rejected_contract.contract_term,
			contract_description=rejected_contract.contract_description,
			department=rejected_contract.department,
			tax_rate=rejected_contract.tax_rate,
			tax_treatment=rejected_contract.tax_treatment,
			payment_terms=rejected_contract.payment_terms,
			contact_name=rejected_contract.contact_name,
			contact_email=rejected_contract.contact_email,
			vendor_address=rejected_contract.vendor_address,
			status=rejected_contract.status,
			tenant_id=rejected_contract.tenant_id,
			created_by=rejected_contract.created_by,
			updated_by=rejected_contract.updated_by,
			created_at=rejected_contract.created_at.isoformat() if rejected_contract.created_at else datetime.now().isoformat(),
			updated_at=rejected_contract.updated_at.isoformat() if rejected_contract.updated_at else datetime.now().isoformat(),
			contract_start_date=rejected_contract.contract_start_date,
			contract_end_date=rejected_contract.contract_end_date,
		)
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except ValueError as e:
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception("Error rejecting contract")
		raise HTTPException(status_code=500, detail=f"Ошибка при отклонении contract: {str(e)}")


@router.delete("/{contract_id}")
async def delete_contract(
	contract_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> dict[str, str]:
	"""Deletes contract by ID"""
	try:
		await contract_manager.delete_contract(
			contract_id=contract_id,
			user=current_user,
		)
		return {"message": "Contract deleted successfully"}
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error deleting contract")
		raise HTTPException(status_code=500, detail=f"Ошибка при удалении contract: {str(e)}")


@router.get("/{contract_id}/files", response_model=List[schemas.ContractFileResponse])
async def get_contract_files(
	contract_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> List[schemas.ContractFileResponse]:
	"""Gets all files for a contract"""
	try:
		files = await contract_manager.get_contract_files(
			contract_id=contract_id,
			user=current_user,
		)
		return [
			schemas.ContractFileResponse(
				id=file.id or 0,
				contract_id=file.contract_id,
				file_url=file.file_url,
				file_type=file.file_type,
				source=file.source,
				created_at=file.created_at.isoformat() if file.created_at else datetime.now().isoformat(),
			)
			for file in files
		]
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting contract files")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении файлов contract: {str(e)}")


@router.get("/files/{file_path:path}")
async def get_contract_file(
	file_path: str,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
	minio_client: MinIOClient = Depends(lambda: MinIOClient()),
) -> StreamingResponse:
	"""Gets a contract file from MinIO by path"""
	try:
		# Extract tenant_id from path (first part of path)
		path_parts = file_path.split("/")
		if not path_parts:
			raise HTTPException(status_code=400, detail="Invalid file path")

		try:
			tenant_id = int(path_parts[0])
		except ValueError:
			raise HTTPException(status_code=400, detail="Invalid tenant ID in file path")

		# Check user access to tenant
		if not contract_manager.check_user_has_access_to_tenant(current_user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError

		# Get file from MinIO
		file_data = await minio_client.get_file(file_path)

		# Determine content type from file extension
		content_type = "application/pdf"
		if file_path.lower().endswith((".png", ".jpg", ".jpeg")):
			content_type = "image/jpeg"
		elif file_path.lower().endswith(".png"):
			content_type = "image/png"

		# Return file as streaming response
		import io
		return StreamingResponse(
			io.BytesIO(file_data),
			media_type=content_type,
			headers={"Content-Disposition": f'inline; filename="{path_parts[-1]}"'},
		)
	except (exceptions.UserNotAuthorizedForTenantError, HTTPException):
		raise
	except Exception as e:
		logger.exception("Error getting contract file")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении файла contract: {str(e)}")


@router.post("/{contract_id}/files", response_model=schemas.ContractFileResponse)
async def create_contract_file(
	contract_id: int,
	file: Annotated[UploadFile, File(...)],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractFileResponse:
	"""Uploads a file for a contract to MinIO and creates a record"""
	try:
		# Read file data
		file_data = await file.read()

		if not file.filename:
			raise HTTPException(status_code=400, detail="File name is required")

		# Create file record and upload to MinIO
		file_dto = await contract_manager.create_contract_file(
			contract_id=contract_id,
			file_data=file_data,
			file_name=file.filename,
			content_type=file.content_type,
			user=current_user,
		)

		return schemas.ContractFileResponse(
			id=file_dto.id or 0,
			contract_id=file_dto.contract_id,
			file_url=file_dto.file_url,
			file_type=file_dto.file_type,
			source=file_dto.source,
			created_at=file_dto.created_at.isoformat() if file_dto.created_at else datetime.now().isoformat(),
		)
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError, HTTPException):
		raise
	except Exception as e:
		logger.exception(f"Error creating contract file: {type(e).__name__}")
		raise HTTPException(status_code=500, detail="Ошибка при создании файла contract")


@router.delete("/files/{file_id}")
async def delete_contract_file(
	file_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> dict:
	"""Deletes a contract file from MinIO and database"""
	try:
		await contract_manager.delete_contract_file(
			file_id=file_id,
			user=current_user,
		)
		return {"message": "File deleted successfully"}
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error deleting contract file")
		raise HTTPException(status_code=500, detail=f"Ошибка при удалении файла contract: {str(e)}")


@router.get("/{contract_id}/history", response_model=List[schemas.ContractHistoryResponse])
async def get_contract_history(
	contract_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> List[schemas.ContractHistoryResponse]:
	"""Gets contract history"""
	from serving.user.service_layer.uow import SqlAlchemyUoW as UserSqlAlchemyUoW

	try:
		history = await contract_manager.get_contract_history(
			contract_id=contract_id,
			user=current_user,
		)

		# Load user information for history entries
		user_ids = {h.user_id for h in history if h.user_id is not None}
		user_map = {}
		if user_ids:
			async with UserSqlAlchemyUoW() as user_uow:
				for user_id in user_ids:
					user_dto = await user_uow.users.get_by_id(user_id)
					if user_dto:
						user_map[user_id] = user_dto.full_name or user_dto.email

		return [
			schemas.ContractHistoryResponse(
				id=h.id or 0,
				contract_id=h.contract_id,
				old_status=h.old_status,
				new_status=h.new_status,
				user_id=h.user_id,
				user_name=user_map.get(h.user_id) if h.user_id else None,
				comment=h.comment,
				update_date=h.update_date.isoformat() if h.update_date else datetime.now().isoformat(),
			)
			for h in history
		]
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting contract history")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении истории contract: {str(e)}")


@router.get("/{contract_id}/linked-invoices", response_model=List[schemas.ContractInvoiceResponse])
async def get_linked_invoices(
	contract_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> List[schemas.ContractInvoiceResponse]:
	"""Gets all linked invoices for a contract"""
	try:
		links = await contract_manager.get_linked_invoices(
			contract_id=contract_id,
			user=current_user,
		)
		return [
			schemas.ContractInvoiceResponse(
				id=link["id"],
				contract_id=link["contract_id"],
				invoice_id=link["invoice_id"],
				match_percentage=link["match_percentage"],
				linked_date=link["linked_date"].isoformat() if isinstance(link["linked_date"], datetime) else link["linked_date"],
				invoice_number=link["invoice_number"],
				invoice_date=link["invoice_date"].isoformat() if hasattr(link["invoice_date"], 'isoformat') else str(link["invoice_date"]),
				invoice_amount=link["invoice_amount"],
				invoice_status=link["invoice_status"],
				invoice_currency=link.get("invoice_currency"),
				supplier_name=link.get("supplier_name"),
			)
			for link in links
		]
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting linked invoices")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении связанных invoices: {str(e)}")


@router.post("/{contract_id}/linked-invoices", response_model=schemas.ContractInvoiceResponse)
async def link_invoice(
	contract_id: int,
	request: schemas.LinkInvoiceRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> schemas.ContractInvoiceResponse:
	"""Links an invoice to a contract"""
	try:
		link = await contract_manager.link_invoice(
			contract_id=contract_id,
			invoice_id=request.invoice_id,
			match_percentage=request.match_percentage,
			user=current_user,
		)
		
		# Get invoice details for response
		from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
		async with InvoiceSqlAlchemyUoW() as invoice_uow:
			invoice = await invoice_uow.invoices.get(link.invoice_id)
			if invoice:
				# Format invoice number as INV-YYYY-XXX (year + padded id)
				year = invoice.invoice_date.year if invoice.invoice_date else datetime.now().year
				invoice_number = f"INV-{year}-{invoice.id:03d}"
			else:
				invoice_number = None
			invoice_date = invoice.invoice_date if invoice else None
			invoice_amount = invoice.total_amount if invoice else None
			invoice_status = invoice.status.value if invoice and hasattr(invoice.status, 'value') else (str(invoice.status) if invoice else None)
			invoice_currency = invoice.currency if invoice else None
			supplier_name = invoice.supplier_name if invoice else None
		
		return schemas.ContractInvoiceResponse(
			id=link.id or 0,
			contract_id=link.contract_id,
			invoice_id=link.invoice_id,
			match_percentage=link.match_percentage,
			linked_date=link.linked_date.isoformat() if link.linked_date else datetime.now().isoformat(),
			invoice_number=invoice_number,
			invoice_date=invoice_date.isoformat() if invoice_date and hasattr(invoice_date, 'isoformat') else (str(invoice_date) if invoice_date else None),
			invoice_amount=invoice_amount,
			invoice_status=invoice_status,
			invoice_currency=invoice_currency,
			supplier_name=supplier_name,
		)
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except ValueError as e:
		# Handle validation errors (e.g., invoice status not APPROVED or PAID)
		logger.warning(f"Validation error linking invoice: {str(e)}")
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception("Error linking invoice")
		raise HTTPException(status_code=500, detail=f"Ошибка при связывании invoice: {str(e)}")


@router.delete("/{contract_id}/linked-invoices/{invoice_id}")
async def unlink_invoice(
	contract_id: int,
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	contract_manager: ContractManager = Depends(ContractManager),
) -> dict:
	"""Unlinks an invoice from a contract"""
	try:
		await contract_manager.unlink_invoice(
			contract_id=contract_id,
			invoice_id=invoice_id,
			user=current_user,
		)
		return {"message": "Invoice unlinked successfully"}
	except (exceptions.ContractNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error unlinking invoice")
		raise HTTPException(status_code=500, detail=f"Ошибка при отвязывании invoice: {str(e)}")

