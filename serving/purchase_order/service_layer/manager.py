from serving.purchase_order.dto.schemas import (
	PurchaseOrderDTO,
	AddressPresetDTO,
	PurchaseOrderStatusEnum,
	PurchaseOrderHistoryDTO,
	PurchaseOrderFileDTO,
	PurchaseOrderInvoiceDTO,
)
from decimal import Decimal
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession
from serving.purchase_order.service_layer.uow import SqlAlchemyUoW
from serving.purchase_order.service_layer import exceptions
from serving.user.entrypoints.schemas import UserResponse
from serving.tenant.dto.schemas import TenantRoleEnum
from serving.logging_setup import get_logger
from serving.invoice.adapters.minio_client import MinIOClient

logger = get_logger()


class PurchaseOrderManager:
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

	async def _generate_po_number(
		self,
		tenant_id: int,
		order_date: datetime.date,
		session: AsyncSession,
	) -> str:
		"""Generates a unique PO number in format PO-YYYY-XXX where YYYY is year and XXX is sequential number"""
		year = order_date.year
		
		# Find the highest PO number for this tenant and year
		from sqlalchemy import select
		from serving.purchase_order.adapters.orm import PurchaseOrder
		
		# Query all PO numbers for this tenant that start with PO-{year}-
		prefix = f"PO-{year}-"
		query = select(PurchaseOrder.po_number).where(
			PurchaseOrder.tenant_id == tenant_id,
			PurchaseOrder.po_number.like(f"{prefix}%")
		)
		result = await session.execute(query)
		existing_numbers = [row[0] for row in result.fetchall()]
		
		# Extract the sequence numbers and find the max
		max_sequence = 0
		for po_num in existing_numbers:
			try:
				# Extract sequence number from PO-YYYY-XXX format
				if po_num.startswith(prefix):
					sequence_str = po_num[len(prefix):]
					sequence = int(sequence_str)
					if sequence > max_sequence:
						max_sequence = sequence
			except (ValueError, IndexError):
				# Skip invalid formats
				continue
		
		# Generate next sequence number (padded to 3 digits)
		next_sequence = max_sequence + 1
		po_number = f"{prefix}{next_sequence:03d}"
		
		logger.info(f"Generated PO number {po_number} for tenant {tenant_id}, year {year}")
		return po_number

	async def create_purchase_order(
		self,
		purchase_order: PurchaseOrderDTO,
		user: UserResponse,
		comment: str | None = None,
	) -> PurchaseOrderDTO:
		"""Creates a new purchase order with access check and history tracking"""
		# Check user access to tenant
		if not self.check_user_has_access_to_tenant(user, purchase_order.tenant_id):
			logger.error(f"User {user.id} does not have access to tenant {purchase_order.tenant_id}")
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			# Auto-generate PO number if not provided
			if not purchase_order.po_number or (isinstance(purchase_order.po_number, str) and not purchase_order.po_number.strip()):
				purchase_order.po_number = await self._generate_po_number(
					tenant_id=purchase_order.tenant_id,
					order_date=purchase_order.order_date,
					session=self.uow.session,
				)
				logger.info(f"Auto-generated PO number: {purchase_order.po_number}")
			
			# Ensure PO number is set (should never happen, but safety check)
			if not purchase_order.po_number:
				raise ValueError("PO number is required but was not generated")
			
			# Set created_by
			purchase_order.created_by = user.id
			
			created_po = await self.uow.purchase_orders.add(purchase_order)
			# Repository already flushes, so ID should be available
			
			# Create history entry for purchase order creation
			# old_status is None since this is a new purchase order
			if not created_po.id:
				logger.error(f"Purchase order ID is None after creation, cannot create history entry")
			else:
				history_entry = PurchaseOrderHistoryDTO(
					purchase_order_id=created_po.id,
					old_status=None,
					new_status=created_po.status,
					user_id=user.id,
					comment=comment,
				)
				await self.uow.purchase_order_history.add(history_entry)
				logger.info(f"Created history entry for purchase order {created_po.id} creation")
			
			await self.uow.commit()
			logger.info(f"Purchase order {created_po.id} created for tenant {purchase_order.tenant_id} by user {user.id}")
			return created_po

	async def get_purchase_order(
		self,
		purchase_order_id: int,
		user: UserResponse,
	) -> PurchaseOrderDTO | None:
		"""Gets purchase order by ID with tenant access check"""
		async with self.uow:
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				return None

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			return po

	async def get_purchase_orders_by_tenant(
		self,
		tenant_id: int,
		user: UserResponse,
	) -> list[PurchaseOrderDTO]:
		"""Gets all purchase orders for tenant with access check"""
		# Check user access to tenant
		if not self.check_user_has_access_to_tenant(user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			pos = await self.uow.purchase_orders.get_by_tenant_id(tenant_id)
			return pos

	async def update_purchase_order(
		self,
		purchase_order_id: int,
		purchase_order: PurchaseOrderDTO,
		user: UserResponse,
		comment: str | None = None,
	) -> PurchaseOrderDTO:
		"""Updates purchase order with access check and status change tracking"""
		async with self.uow:
			# Get existing purchase order for access check
			existing_po = await self.uow.purchase_orders.get(purchase_order_id)
			if not existing_po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, existing_po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Track all updates in history (including when status doesn't change)
			old_status = existing_po.status
			new_status = purchase_order.status
			
			# Create history entry for all updates
			history_entry = PurchaseOrderHistoryDTO(
				purchase_order_id=purchase_order_id,
				old_status=old_status,
				new_status=new_status,
				user_id=user.id,
				comment=comment,
			)
			await self.uow.purchase_order_history.add(history_entry)
			
			if old_status != new_status:
				logger.info(
					f"Purchase order {purchase_order_id} status changed from {old_status} to {new_status} by user {user.id}"
				)
			else:
				logger.info(
					f"Purchase order {purchase_order_id} updated by user {user.id} (status: {new_status})"
				)

			# Set ID and preserve immutable fields
			purchase_order.id = purchase_order_id
			purchase_order.tenant_id = existing_po.tenant_id
			purchase_order.created_by = existing_po.created_by

			updated_po = await self.uow.purchase_orders.update(purchase_order)
			await self.uow.commit()
			return updated_po

	async def delete_purchase_order(
		self,
		purchase_order_id: int,
		user: UserResponse,
	) -> None:
		"""Deletes purchase order with access check - only allows deletion of DRAFT purchase orders"""
		async with self.uow:
			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Only allow deletion of DRAFT purchase orders
			if po.status != PurchaseOrderStatusEnum.DRAFT:
				raise exceptions.PurchaseOrderNotDeletableError(
					f"Cannot delete purchase order with status {po.status}. Only DRAFT purchase orders can be deleted."
				)

			await self.uow.purchase_orders.delete(purchase_order_id)
			await self.uow.commit()
			logger.info(f"Purchase order {purchase_order_id} deleted")

	# Address Preset methods
	async def create_address_preset(
		self,
		address_preset: AddressPresetDTO,
		user: UserResponse,
	) -> AddressPresetDTO:
		"""Creates a new address preset with access check"""
		if not self.check_user_has_access_to_tenant(user, address_preset.tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			created_ap = await self.uow.address_presets.add(address_preset)
			await self.uow.commit()
			return created_ap

	async def get_address_presets_by_tenant(
		self,
		tenant_id: int,
		user: UserResponse,
	) -> list[AddressPresetDTO]:
		"""Gets all address presets for tenant with access check"""
		if not self.check_user_has_access_to_tenant(user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError

		async with self.uow:
			aps = await self.uow.address_presets.get_by_tenant_id(tenant_id)
			return aps

	async def update_address_preset(
		self,
		address_preset_id: int,
		address_preset: AddressPresetDTO,
		user: UserResponse,
	) -> AddressPresetDTO:
		"""Updates address preset with access check"""
		async with self.uow:
			# Get existing preset for access check
			existing_ap = await self.uow.address_presets.get(address_preset_id)
			if not existing_ap:
				raise ValueError(f"Address preset with ID {address_preset_id} not found")

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, existing_ap.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Set ID and preserve tenant_id
			address_preset.id = address_preset_id
			address_preset.tenant_id = existing_ap.tenant_id

			updated_ap = await self.uow.address_presets.update(address_preset)
			await self.uow.commit()
			return updated_ap

	async def approve_purchase_order(
		self,
		purchase_order_id: int,
		user: UserResponse,
		comment: str | None = None,
	) -> PurchaseOrderDTO:
		"""Approves a purchase order - only ADMIN or FINANCE_MANAGER can approve"""
		async with self.uow:
			# Get purchase order
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Check if user can approve (must be ADMIN or FINANCE_MANAGER)
			if not self.check_user_can_approve_reject(user, po.tenant_id):
				from fastapi import HTTPException, status
				raise HTTPException(
					status_code=status.HTTP_403_FORBIDDEN,
					detail="Only ADMIN or FINANCE_MANAGER can approve purchase orders"
				)

			# Check if PO is in PENDING_APPROVAL status
			if po.status != PurchaseOrderStatusEnum.PENDING_APPROVAL:
				raise ValueError(
					f"Cannot approve purchase order with status {po.status}. Only PENDING_APPROVAL purchase orders can be approved."
				)

			# Update status to APPROVED
			old_status = po.status
			po.status = PurchaseOrderStatusEnum.APPROVED

			# Create history entry
			history_entry = PurchaseOrderHistoryDTO(
				purchase_order_id=purchase_order_id,
				old_status=old_status,
				new_status=PurchaseOrderStatusEnum.APPROVED,
				user_id=user.id,
				comment=comment,
			)
			await self.uow.purchase_order_history.add(history_entry)

			updated_po = await self.uow.purchase_orders.update(po)
			await self.uow.commit()
			logger.info(f"Purchase order {purchase_order_id} approved by user {user.id}")
			return updated_po

	async def reject_purchase_order(
		self,
		purchase_order_id: int,
		user: UserResponse,
		comment: str | None = None,
	) -> PurchaseOrderDTO:
		"""Rejects a purchase order - only ADMIN or FINANCE_MANAGER can reject"""
		async with self.uow:
			# Get purchase order
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Check if user can reject (must be ADMIN or FINANCE_MANAGER)
			if not self.check_user_can_approve_reject(user, po.tenant_id):
				from fastapi import HTTPException, status
				raise HTTPException(
					status_code=status.HTTP_403_FORBIDDEN,
					detail="Only ADMIN or FINANCE_MANAGER can reject purchase orders"
				)

			# Check if PO is in PENDING_APPROVAL status
			if po.status != PurchaseOrderStatusEnum.PENDING_APPROVAL:
				raise ValueError(
					f"Cannot reject purchase order with status {po.status}. Only PENDING_APPROVAL purchase orders can be rejected."
				)

			# Update status to REJECTED
			old_status = po.status
			po.status = PurchaseOrderStatusEnum.REJECTED

			# Create history entry
			history_entry = PurchaseOrderHistoryDTO(
				purchase_order_id=purchase_order_id,
				old_status=old_status,
				new_status=PurchaseOrderStatusEnum.REJECTED,
				user_id=user.id,
				comment=comment,
			)
			await self.uow.purchase_order_history.add(history_entry)

			updated_po = await self.uow.purchase_orders.update(po)
			await self.uow.commit()
			logger.info(f"Purchase order {purchase_order_id} rejected by user {user.id}")
			return updated_po

	async def get_purchase_order_history(
		self,
		purchase_order_id: int,
		user: UserResponse,
	) -> list[PurchaseOrderHistoryDTO]:
		"""Gets purchase order history with access check"""
		from serving.user.service_layer.uow import SqlAlchemyUoW as UserSqlAlchemyUoW
		
		async with self.uow:
			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			history = await self.uow.purchase_order_history.get_by_purchase_order_id(purchase_order_id)
			
			# Load user information for history entries
			user_ids = {h.user_id for h in history if h.user_id is not None}
			user_map = {}
			if user_ids:
				async with UserSqlAlchemyUoW() as user_uow:
					for user_id in user_ids:
						user_dto = await user_uow.users.get_by_id(user_id)
						if user_dto:
							user_map[user_id] = user_dto.full_name or user_dto.email
			
			# Add user_name to history entries (store in comment metadata or extend DTO)
			# For now, we'll add it as a note that can be accessed via the API response
			# The frontend can use user_id to display, and we can enhance the response schema later
			
			return history

	async def get_purchase_order_files(
		self,
		purchase_order_id: int,
		user: UserResponse,
	) -> list[PurchaseOrderFileDTO]:
		"""Gets purchase order files with access check"""
		async with self.uow:
			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			files = await self.uow.purchase_order_files.get_by_purchase_order_id(purchase_order_id)
			return files

	async def create_purchase_order_file(
		self,
		purchase_order_id: int,
		file_data: bytes,
		file_name: str,
		content_type: str | None,
		user: UserResponse,
	) -> PurchaseOrderFileDTO:
		"""Creates a purchase order file with access check and uploads to MinIO"""
		import io
		
		try:
			async with self.uow:
				# Get purchase order for access check
				po = await self.uow.purchase_orders.get(purchase_order_id)
				if not po:
					raise exceptions.PurchaseOrderNotFoundError

				# Check user access to tenant
				if not self.check_user_has_access_to_tenant(user, po.tenant_id):
					raise exceptions.UserNotAuthorizedForTenantError
				
				# Prevent attaching files if PO is REJECTED
				if po.status == PurchaseOrderStatusEnum.REJECTED:
					raise ValueError(f"Cannot attach file: purchase order is {po.status.value}. Rejected purchase orders cannot have files attached.")

				# Upload file to MinIO
				file_io = io.BytesIO(file_data)
				minio_path = await self.minio_client.upload_file(
					file_io,
					file_name,
					tenant_id=po.tenant_id,
					content_type=content_type or "application/octet-stream",
				)

				# Form API URL for file access
				api_file_url = f"/api/purchase-orders/files/{minio_path}"

				# Determine file type from extension
				file_type = content_type
				if not file_type:
					file_extension = file_name.split(".")[-1] if "." in file_name else ""
					if file_extension.lower() in ["pdf"]:
						file_type = "application/pdf"
					elif file_extension.lower() in ["jpg", "jpeg", "png", "gif"]:
						file_type = f"image/{file_extension.lower()}"
				else:
					file_type = "application/octet-stream"

				file_dto = PurchaseOrderFileDTO(
					purchase_order_id=purchase_order_id,
					file_url=api_file_url,
					file_type=file_type,
					source=file_name,  # Store original filename in source field
				)
				created_file = await self.uow.purchase_order_files.add(file_dto)
				
				# Create history entry for document upload
				history_entry = PurchaseOrderHistoryDTO(
					purchase_order_id=purchase_order_id,
					old_status=po.status,
					new_status=po.status,  # Status doesn't change on document upload
					user_id=user.id,
					comment=f"Document uploaded: {file_name}",
				)
				await self.uow.purchase_order_history.add(history_entry)
				
				await self.uow.commit()
				return created_file
		except Exception as e:
			logger.exception(f"Error creating purchase order file: {str(e)}")
			raise

	async def delete_purchase_order_file(
		self,
		file_id: int,
		user: UserResponse,
	) -> None:
		"""Deletes a purchase order file with access check and removes from MinIO"""
		async with self.uow:
			# Get file to find purchase order
			file_dto = await self.uow.purchase_order_files.get(file_id)
			if not file_dto:
				raise exceptions.PurchaseOrderNotFoundError

			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(file_dto.purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Extract MinIO path from file_url (format: /api/purchase-orders/files/tenant_id/year/month/filename)
			minio_path = file_dto.file_url.replace("/api/purchase-orders/files/", "")
			
			# Delete from MinIO
			try:
				await self.minio_client.delete_file(minio_path)
			except Exception as e:
				logger.warning(f"Failed to delete file {minio_path} from MinIO: {e}")

			# Delete from database
			await self.uow.purchase_order_files.delete(file_id)
			await self.uow.commit()

	async def get_linked_invoices(
		self,
		purchase_order_id: int,
		user: UserResponse,
	) -> list[dict]:
		"""Gets linked invoices for a purchase order with access check and invoice details"""
		from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
		
		async with self.uow:
			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			links = await self.uow.purchase_order_invoices.get_by_purchase_order_id(purchase_order_id)
			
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
							
							# Debug: Log invoice data - check all attributes
							logger.info(f"Linked invoice {link.invoice_id}: invoice type={type(invoice)}, supplier_name={getattr(invoice, 'supplier_name', 'NOT_FOUND')}, invoice_id={getattr(invoice, 'id', 'NOT_FOUND')}")
							if hasattr(invoice, 'model_dump'):
								logger.info(f"Invoice model_dump: {invoice.model_dump()}")
							elif hasattr(invoice, '__dict__'):
								logger.info(f"Invoice __dict__: {invoice.__dict__}")
							
							# Get supplier_name directly from invoice DTO
							supplier_name = invoice.supplier_name
							logger.info(f"Linked invoice {link.invoice_id}: supplier_name={supplier_name}, invoice.id={invoice.id}, invoice type={type(invoice)}")
							
							result.append({
								"id": link.id,
								"purchase_order_id": link.purchase_order_id,
								"invoice_id": link.invoice_id,
								"match_percentage": link.match_percentage,
								"linked_date": link.linked_date,
								"invoice_number": invoice_number,
								"invoice_date": invoice.invoice_date,
								"invoice_amount": invoice.total_amount,
								"invoice_status": invoice.status.value if hasattr(invoice.status, 'value') else str(invoice.status),
								"invoice_currency": invoice.currency or "EUR",
								"supplier_name": supplier_name,
							})
			
			return result

	async def link_invoice(
		self,
		purchase_order_id: int,
		invoice_id: int,
		match_percentage: Decimal | None,
		user: UserResponse,
	) -> PurchaseOrderInvoiceDTO:
		"""Links an invoice to a purchase order with access check"""
		from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
		
		async with self.uow:
			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError
			
			# Prevent linking invoices if PO is REJECTED
			if po.status == PurchaseOrderStatusEnum.REJECTED:
				raise ValueError(f"Cannot link invoice: purchase order is {po.status.value}. Rejected purchase orders cannot have invoices linked.")

			# Verify invoice exists and belongs to same tenant
			async with InvoiceSqlAlchemyUoW() as invoice_uow:
				invoice = await invoice_uow.invoices.get(invoice_id)
				if not invoice:
					raise exceptions.PurchaseOrderNotFoundError  # Reuse exception for now
				
				if invoice.tenant_id != po.tenant_id:
					raise exceptions.UserNotAuthorizedForTenantError
				
				# Only allow linking invoices that are APPROVED or PAID
				from serving.invoice.dto.schemas import InvoiceStatusEnum
				if invoice.status not in [InvoiceStatusEnum.APPROVED, InvoiceStatusEnum.PAID]:
					raise ValueError(f"Cannot link invoice: only APPROVED or PAID invoices can be linked to purchase orders. Current status: {invoice.status.value}")

			# Create link
			link_dto = PurchaseOrderInvoiceDTO(
				purchase_order_id=purchase_order_id,
				invoice_id=invoice_id,
				match_percentage=match_percentage,
			)
			created_link = await self.uow.purchase_order_invoices.add(link_dto)
			
			# Create history entry for invoice linking
			# Format invoice number for the comment
			year = invoice.invoice_date.year if invoice.invoice_date else datetime.now().year
			invoice_number = f"INV-{year}-{invoice.id:03d}"
			history_entry = PurchaseOrderHistoryDTO(
				purchase_order_id=purchase_order_id,
				old_status=po.status,
				new_status=po.status,  # Status doesn't change on invoice linking
				user_id=user.id,
				comment=f"Invoice linked: {invoice_number}",
			)
			await self.uow.purchase_order_history.add(history_entry)
			
			await self.uow.commit()
			return created_link

	async def unlink_invoice(
		self,
		purchase_order_id: int,
		invoice_id: int,
		user: UserResponse,
	) -> None:
		"""Unlinks an invoice from a purchase order with access check"""
		async with self.uow:
			# Get purchase order for access check
			po = await self.uow.purchase_orders.get(purchase_order_id)
			if not po:
				raise exceptions.PurchaseOrderNotFoundError

			# Check user access to tenant
			if not self.check_user_has_access_to_tenant(user, po.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Get invoice details for history entry
			from serving.invoice.service_layer.uow import SqlAlchemyUoW as InvoiceSqlAlchemyUoW
			async with InvoiceSqlAlchemyUoW() as invoice_uow:
				invoice = await invoice_uow.invoices.get(invoice_id)
				invoice_number = None
				if invoice:
					year = invoice.invoice_date.year if invoice.invoice_date else datetime.now().year
					invoice_number = f"INV-{year}-{invoice.id:03d}"

			# Delete link
			await self.uow.purchase_order_invoices.delete_by_ids(purchase_order_id, invoice_id)
			
			# Create history entry for invoice unlinking
			history_entry = PurchaseOrderHistoryDTO(
				purchase_order_id=purchase_order_id,
				old_status=po.status,
				new_status=po.status,  # Status doesn't change on invoice unlinking
				user_id=user.id,
				comment=f"Invoice unlinked: {invoice_number or f'Invoice #{invoice_id}'}",
			)
			await self.uow.purchase_order_history.add(history_entry)
			
			await self.uow.commit()

