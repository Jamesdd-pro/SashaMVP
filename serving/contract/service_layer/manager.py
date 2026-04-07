from datetime import date, datetime
from decimal import Decimal
from fastapi import UploadFile

from serving.contract.dto.schemas import (
	ContractDTO,
	ContractStatusEnum,
	ContractFileDTO,
	ContractFileTypeEnum,
	ContractFileSourceEnum,
	ContractBillingFrequencyEnum,
	ContractHistoryDTO,
	ContractInvoiceDTO,
)
from serving.contract.service_layer.uow import SqlAlchemyUoW
from serving.contract.service_layer import exceptions
from serving.user.entrypoints.schemas import UserResponse
from serving.invoice.adapters.minio_client import MinIOClient
from serving.logging_setup import get_logger
from serving.tenant.dto.schemas import TenantRoleEnum

logger = get_logger()


class ContractManager:
	def __init__(self) -> None:
		super().__init__()
		self.uow = SqlAlchemyUoW()
		self.minio_client = MinIOClient()

	def check_user_has_access_to_tenant(
		self,
		user: UserResponse,
		tenant_id: int,
	) -> bool:
		"""Checks if user has access to tenant"""
		for participation in user.participations:
			if participation.tenant_id == tenant_id:
				return True
		return False

	def check_user_can_approve_reject(
		self,
		user: UserResponse,
		tenant_id: int,
	) -> bool:
		"""Checks if user has ADMIN or FINANCE_MANAGER role for the tenant"""
		for participation in user.participations:
			if participation.tenant_id == tenant_id:
				return participation.role in (TenantRoleEnum.ADMIN, TenantRoleEnum.FINANCE_MANAGER)
		return False

	async def create_contract(
		self,
		contract: ContractDTO,
		user: UserResponse,
		comment: str | None = None,
	) -> ContractDTO:
		"""Creates a new contract with access check and history tracking"""
		# Check user access to tenant
		if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
			logger.error(f"User {user.id} does not have access to tenant {contract.tenant_id}")
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			# Set created_by
			contract.created_by = user.id
			
			created_contract = await self.uow.contracts.add(contract)
			
			# Create history entry for contract creation
			if created_contract.id:
				history_entry = ContractHistoryDTO(
					contract_id=created_contract.id,
					old_status=None,
					new_status=created_contract.status,
					user_id=user.id,
					comment=comment,
				)
				await self.uow.contract_history.add(history_entry)
				logger.info(f"Created history entry for contract {created_contract.id} creation")
			
			await self.uow.commit()
			logger.info(f"Contract {created_contract.id} created for tenant {contract.tenant_id} by user {user.id}")
			return created_contract

	async def get_contract(
		self,
		contract_id: int,
		user: UserResponse,
	) -> ContractDTO | None:
		"""Gets contract by ID with tenant access check"""
		async with self.uow:
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				return None

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			return contract

	async def get_contracts_by_tenant(
		self,
		tenant_id: int,
		user: UserResponse,
	) -> list[ContractDTO]:
		"""Gets all contracts for tenant with access check"""
		# Check user access to tenant
		if not self.check_user_has_access_to_tenant(user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			contracts = await self.uow.contracts.get_by_tenant_id(tenant_id)
			return contracts

	async def update_contract(
		self,
		contract_id: int,
		contract: ContractDTO,
		user: UserResponse,
		comment: str | None = None,
	) -> ContractDTO:
		"""Updates contract with access check and status change tracking"""
		async with self.uow:
			# Get existing contract for access check
			existing_contract = await self.uow.contracts.get(contract_id)
			if not existing_contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, existing_contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Track all updates in history (including when status doesn't change)
			old_status = existing_contract.status
			new_status = contract.status if contract.status else existing_contract.status
			
			# Create history entry for all updates
			history_entry = ContractHistoryDTO(
				contract_id=contract_id,
				old_status=old_status,
				new_status=new_status,
				user_id=user.id,
				comment=comment,
			)
			await self.uow.contract_history.add(history_entry)
			
			if old_status != new_status:
				logger.info(
					f"Contract {contract_id} status changed from {old_status} to {new_status} by user {user.id}"
				)
			else:
				logger.info(
					f"Contract {contract_id} updated by user {user.id} (status: {new_status})"
				)

			# Set ID and preserve immutable fields
			contract.id = contract_id
			contract.tenant_id = existing_contract.tenant_id
			contract.created_by = existing_contract.created_by
			contract.updated_by = user.id

			updated_contract = await self.uow.contracts.update(contract)
			await self.uow.commit()
			logger.info(f"Contract {contract_id} updated by user {user.id}")
			return updated_contract

	async def delete_contract(
		self,
		contract_id: int,
		user: UserResponse,
	) -> None:
		"""Deletes contract with access check"""
		async with self.uow:
			# Get contract for access check
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			await self.uow.contracts.delete(contract_id)
			await self.uow.commit()
			logger.info(f"Contract {contract_id} deleted")

	async def approve_contract(
		self,
		contract_id: int,
		user: UserResponse,
		comment: str | None = None,
	) -> ContractDTO:
		"""Approves a contract - only ADMIN or FINANCE_MANAGER can approve"""
		async with self.uow:
			# Get contract
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Check if user can approve (must be ADMIN or FINANCE_MANAGER)
			if not self.check_user_can_approve_reject(user, contract.tenant_id):
				from fastapi import HTTPException, status
				raise HTTPException(
					status_code=status.HTTP_403_FORBIDDEN,
					detail="Only ADMIN or FINANCE_MANAGER can approve contracts"
				)

			# Check if contract is in PENDING_FOR_APPROVAL status
			if contract.status != ContractStatusEnum.PENDING_FOR_APPROVAL:
				raise ValueError(
					f"Cannot approve contract with status {contract.status}. Only PENDING_FOR_APPROVAL contracts can be approved."
				)

			# Update status to APPROVED
			old_status = contract.status
			contract.status = ContractStatusEnum.APPROVED

			# Create history entry
			history_entry = ContractHistoryDTO(
				contract_id=contract_id,
				old_status=old_status,
				new_status=ContractStatusEnum.APPROVED,
				user_id=user.id,
				comment=comment,
			)
			await self.uow.contract_history.add(history_entry)

			updated_contract = await self.uow.contracts.update(contract)
			await self.uow.commit()
			logger.info(f"Contract {contract_id} approved by user {user.id}")
			return updated_contract

	async def reject_contract(
		self,
		contract_id: int,
		user: UserResponse,
		comment: str | None = None,
	) -> ContractDTO:
		"""Rejects a contract - only ADMIN or FINANCE_MANAGER can reject"""
		async with self.uow:
			# Get contract
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Check if user can reject (must be ADMIN or FINANCE_MANAGER)
			if not self.check_user_can_approve_reject(user, contract.tenant_id):
				from fastapi import HTTPException, status
				raise HTTPException(
					status_code=status.HTTP_403_FORBIDDEN,
					detail="Only ADMIN or FINANCE_MANAGER can reject contracts"
				)

			# Check if contract is in PENDING_FOR_APPROVAL status
			if contract.status != ContractStatusEnum.PENDING_FOR_APPROVAL:
				raise ValueError(
					f"Cannot reject contract with status {contract.status}. Only PENDING_FOR_APPROVAL contracts can be rejected."
				)

			# Update status to REJECTED
			old_status = contract.status
			contract.status = ContractStatusEnum.REJECTED

			# Create history entry
			history_entry = ContractHistoryDTO(
				contract_id=contract_id,
				old_status=old_status,
				new_status=ContractStatusEnum.REJECTED,
				user_id=user.id,
				comment=comment,
			)
			await self.uow.contract_history.add(history_entry)

			updated_contract = await self.uow.contracts.update(contract)
			await self.uow.commit()
			logger.info(f"Contract {contract_id} rejected by user {user.id}")
			return updated_contract

	async def get_contract_history(
		self,
		contract_id: int,
		user: UserResponse,
	) -> list[ContractHistoryDTO]:
		"""Gets contract history with access check"""
		async with self.uow:
			# Get contract for access check
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			history = await self.uow.contract_history.get_by_contract_id(contract_id)
			return history

	async def get_contract_files(
		self,
		contract_id: int,
		user: UserResponse,
	) -> list[ContractFileDTO]:
		"""Gets all files for a contract with access check"""
		async with self.uow:
			# Get contract for access check
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Get files
			files = await self.uow.contract_files.get_by_contract_id(contract_id)
			return files

	async def create_contract_file(
		self,
		contract_id: int,
		file_data: bytes,
		file_name: str,
		content_type: str | None,
		user: UserResponse,
	) -> ContractFileDTO:
		"""Creates a contract file with access check and uploads to MinIO"""
		import io

		try:
			async with self.uow:
				# Get contract for access check
				contract = await self.uow.contracts.get(contract_id)
				if not contract:
					raise exceptions.ContractNotFoundError

				# Check user access to tenant
				if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
					raise exceptions.UserNotAuthorizedForTenantError

				# Upload file to MinIO
				file_io = io.BytesIO(file_data)
				minio_path = await self.minio_client.upload_file(
					file_io,
					file_name,
					tenant_id=contract.tenant_id,
					content_type=content_type or "application/octet-stream",
				)

				# Form API URL for file access
				api_file_url = f"/api/contracts/files/{minio_path}"

				# Determine file type from extension
				file_type = ContractFileTypeEnum.PDF
				if content_type:
					if "image" in content_type:
						file_type = ContractFileTypeEnum.IMAGE
					elif "pdf" in content_type:
						file_type = ContractFileTypeEnum.PDF
				else:
					file_extension = file_name.split(".")[-1] if "." in file_name else ""
					if file_extension.lower() in ["jpg", "jpeg", "png", "gif"]:
						file_type = ContractFileTypeEnum.IMAGE

				file_dto = ContractFileDTO(
					contract_id=contract_id,
					file_url=api_file_url,
					file_type=file_type,
					source=ContractFileSourceEnum.MANUAL_UPLOAD,
					ocr_text=None,
				)

				created_file = await self.uow.contract_files.add(file_dto)
				
				# Create history entry for document upload
				history_entry = ContractHistoryDTO(
					contract_id=contract_id,
					old_status=contract.status,
					new_status=contract.status,  # Status doesn't change on document upload
					user_id=user.id,
					comment=f"Document uploaded: {file_name}",
				)
				await self.uow.contract_history.add(history_entry)
				
				await self.uow.commit()
				logger.info(f"Contract file created: {created_file.id} for contract {contract_id}")
				return created_file
		except Exception as e:
			logger.error(f"Error creating contract file: {str(e)}")
			raise

	async def delete_contract_file(
		self,
		file_id: int,
		user: UserResponse,
	) -> None:
		"""Deletes a contract file with access check and removes from MinIO"""
		async with self.uow:
			# Get file to find contract
			file_dto = await self.uow.contract_files.get(file_id)
			if not file_dto:
				raise exceptions.ContractNotFoundError

			# Get contract for access check
			contract = await self.uow.contracts.get(file_dto.contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Extract MinIO path from file_url (format: /api/contracts/files/tenant_id/year/month/filename)
			minio_path = file_dto.file_url.replace("/api/contracts/files/", "")

			# Delete from MinIO
			try:
				await self.minio_client.delete_file(minio_path)
			except Exception as e:
				logger.warning(f"Failed to delete file {minio_path} from MinIO: {e}")

			# Delete from database
			await self.uow.contract_files.delete(file_id)
			await self.uow.commit()
			logger.info(f"Contract file {file_id} deleted")

	async def upload_contract_files(
		self,
		files: list[UploadFile],
		tenant_id: int,
		user: UserResponse,
	) -> tuple[int, list[str]]:
		"""
		Загружает файлы контракта в MinIO и создает записи в БД со статусом NEW.
		Парсинг происходит асинхронно в отдельном микросервисе (contract-worker).
		
		Args:
			files: Список файлов для загрузки
			tenant_id: ID tenant, к которому привязан contract
			user: Пользователь, загружающий файлы
		
		Returns:
			Tuple с ID последнего созданного contract и списком URL файлов
		"""
		logger.info(f"[UPLOAD] Starting upload_contract_files: tenant_id={tenant_id}, user_id={user.id}, files_count={len(files)}")
		
		# Проверяем доступ пользователя к tenant
		if not self.check_user_has_access_to_tenant(user, tenant_id):
			logger.error(f"[UPLOAD] User {user.id} does not have access to tenant {tenant_id}")
			raise exceptions.UserNotAuthorizedForTenantError

		if not files:
			raise ValueError("No files provided")

		created_contract_ids: list[int] = []
		file_urls: list[str] = []

		# Создаем отдельный contract для каждого файла (быстро, без парсинга)
		for file in files:
			contract_id: int | None = None
			file_url: str | None = None

			# Определяем тип файла
			file_type = ContractFileTypeEnum.PDF
			if file.content_type:
				if "image" in file.content_type:
					file_type = ContractFileTypeEnum.IMAGE
				elif "pdf" in file.content_type:
					file_type = ContractFileTypeEnum.PDF

			async with self.uow:
				try:
					# Создаем contract со статусом PROCESSING (будет обработан contract-worker)
					contract = ContractDTO(
						vendor="Processing...",
						billing_frequency=ContractBillingFrequencyEnum.MONTHLY,
						amount=Decimal("0.00"),
						contract_start_date=date.today(),
						contract_end_date=date.today(),
						status=ContractStatusEnum.PROCESSING,
						tenant_id=tenant_id,
						created_by=user.id,
					)

					logger.debug(f"Creating contract for tenant {tenant_id}, user {user.id}, file {file.filename}")
					created_contract = await self.uow.contracts.add(contract)
					contract_id = created_contract.id
					if contract_id is None:
						raise ValueError("Failed to create contract")
					logger.info(f"[UPLOAD] Contract created with ID: {contract_id} (status=PROCESSING, pending processing)")
					
					# Create history entry for contract creation
					history_entry = ContractHistoryDTO(
						contract_id=contract_id,
						old_status=None,
						new_status=ContractStatusEnum.PROCESSING,
						user_id=user.id,
						comment=None,
					)
					await self.uow.contract_history.add(history_entry)
					logger.debug(f"[UPLOAD] Created history entry for contract {contract_id} creation")

					# Загружаем в MinIO
					file_url = await self.minio_client.upload_file(
						file.file,
						file.filename or "contract.pdf",
						tenant_id=tenant_id,
						content_type=file.content_type or "application/pdf",
					)

					# Формируем полный URL для доступа к файлу через API
					api_file_url = f"/api/contracts/files/{file_url}"

					# Создаем запись о файле (без OCR текста - будет заполнен worker'ом)
					contract_file = ContractFileDTO(
						contract_id=contract_id,
						file_url=api_file_url,
						file_type=file_type,
						source=ContractFileSourceEnum.MANUAL_UPLOAD,
						ocr_text=None,
					)

					await self.uow.contract_files.add(contract_file)
					file_urls.append(api_file_url)
					logger.debug(f"[UPLOAD] Added file record for contract {contract_id}: {api_file_url}")

					# Коммитим contract и файл
					await self.uow.commit()
					logger.info(f"[UPLOAD] Contract {contract_id} saved with file {file.filename}")
					
					created_contract_ids.append(contract_id)
				except Exception as e:
					logger.error(f"Error in upload_contract_files for file {file.filename}: {repr(e)}", exc_info=True)
					await self.uow.rollback()
					continue

		if not created_contract_ids:
			raise ValueError("Failed to create any contracts")

		last_contract_id = created_contract_ids[-1]
		logger.info(f"[UPLOAD] Created {len(created_contract_ids)} contract(s): {created_contract_ids} (pending processing)")
		return last_contract_id, file_urls

	async def get_linked_invoices(
		self,
		contract_id: int,
		user: UserResponse,
	) -> list[dict]:
		"""Gets linked invoices for a contract with access check and invoice details"""
		from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
		
		async with self.uow:
			# Get contract for access check
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			links = await self.uow.contract_invoices.get_by_contract_id(contract_id)
			
			# Load invoice details
			result = []
			if links:
				async with InvoiceSqlAlchemyUoW() as invoice_uow:
					for link in links:
						invoice = await invoice_uow.invoices.get(link.invoice_id)
						if invoice:
							# Format invoice number as INV-YYYY-XXX (year + padded id)
							year = invoice.invoice_date.year if invoice.invoice_date else datetime.now().year
							invoice_number = f"INV-{year}-{invoice.id:03d}"
							
							result.append({
								"id": link.id,
								"contract_id": link.contract_id,
								"invoice_id": link.invoice_id,
								"match_percentage": link.match_percentage,
								"linked_date": link.linked_date,
								"invoice_number": invoice_number,
								"invoice_date": invoice.invoice_date,
								"invoice_amount": invoice.total_amount,
								"invoice_status": invoice.status.value if hasattr(invoice.status, 'value') else str(invoice.status),
								"invoice_currency": invoice.currency or "EUR",
								"supplier_name": invoice.supplier_name,
							})
			
			return result

	async def link_invoice(
		self,
		contract_id: int,
		invoice_id: int,
		match_percentage: Decimal | None,
		user: UserResponse,
	) -> ContractInvoiceDTO:
		"""Links an invoice to a contract with access check"""
		from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
		
		async with self.uow:
			# Get contract for access check
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError
			
			# Prevent linking invoices if contract is EXPIRED
			if contract.status == ContractStatusEnum.EXPIRED:
				raise ValueError(f"Cannot link invoice: contract is {contract.status.value}. Only active contracts can have invoices linked.")

			# Verify invoice exists and belongs to same tenant
			async with InvoiceSqlAlchemyUoW() as invoice_uow:
				invoice = await invoice_uow.invoices.get(invoice_id)
				if not invoice:
					raise exceptions.ContractNotFoundError  # Reuse exception for now
				
				if invoice.tenant_id != contract.tenant_id:
					raise exceptions.UserNotAuthorizedForTenantError
				
				# Only allow linking invoices that are APPROVED or PAID
				from serving.invoice.dto.schemas import InvoiceStatusEnum
				if invoice.status not in [InvoiceStatusEnum.APPROVED, InvoiceStatusEnum.PAID]:
					raise ValueError(f"Cannot link invoice: only APPROVED or PAID invoices can be linked to contracts. Current status: {invoice.status.value}")

			# Create link
			link_dto = ContractInvoiceDTO(
				contract_id=contract_id,
				invoice_id=invoice_id,
				match_percentage=match_percentage,
			)
			created_link = await self.uow.contract_invoices.add(link_dto)
			
			# Create history entry for invoice linking
			# Format invoice number for the comment
			from datetime import datetime
			year = invoice.invoice_date.year if invoice.invoice_date else datetime.now().year
			invoice_number = f"INV-{year}-{invoice.id:03d}"
			history_entry = ContractHistoryDTO(
				contract_id=contract_id,
				old_status=contract.status,
				new_status=contract.status,  # Status doesn't change on invoice linking
				user_id=user.id,
				comment=f"Invoice linked: {invoice_number}",
			)
			await self.uow.contract_history.add(history_entry)
			
			await self.uow.commit()
			return created_link

	async def unlink_invoice(
		self,
		contract_id: int,
		invoice_id: int,
		user: UserResponse,
	) -> None:
		"""Unlinks an invoice from a contract with access check"""
		async with self.uow:
			# Get contract for access check
			contract = await self.uow.contracts.get(contract_id)
			if not contract:
				raise exceptions.ContractNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, contract.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Get invoice details for history entry
			from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
			from datetime import datetime
			async with InvoiceSqlAlchemyUoW() as invoice_uow:
				invoice = await invoice_uow.invoices.get(invoice_id)
				invoice_number = None
				if invoice:
					year = invoice.invoice_date.year if invoice.invoice_date else datetime.now().year
					invoice_number = f"INV-{year}-{invoice.id:03d}"

			# Delete link
			await self.uow.contract_invoices.delete_by_ids(contract_id, invoice_id)
			
			# Create history entry for invoice unlinking
			history_entry = ContractHistoryDTO(
				contract_id=contract_id,
				old_status=contract.status,
				new_status=contract.status,  # Status doesn't change on invoice unlinking
				user_id=user.id,
				comment=f"Invoice unlinked: {invoice_number or f'Invoice #{invoice_id}'}",
			)
			await self.uow.contract_history.add(history_entry)
			
			await self.uow.commit()

