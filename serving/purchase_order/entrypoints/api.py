from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse
from datetime import datetime
import io

from serving.purchase_order.service_layer.manager import PurchaseOrderManager
from serving.purchase_order.entrypoints import schemas
from serving.purchase_order.service_layer import exceptions
from serving.purchase_order.dto.schemas import (
	PurchaseOrderDTO,
	AddressPresetDTO,
	PurchaseOrderStatusEnum,
	PurchaseOrderHistoryDTO,
)
from serving.user.entrypoints.schemas import UserResponse
from serving.user.service_layer.manager import UserManager
from serving.logging_setup import get_logger
from serving.invoice.adapters.minio_client import MinIOClient

logger = get_logger()

router = APIRouter(prefix="/purchase-orders")


@router.post("/", response_model=schemas.PurchaseOrderResponse)
async def create_purchase_order(
	purchase_order_request: schemas.CreatePurchaseOrderRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant, к которому привязан purchase order")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderResponse:
	"""Creates a new purchase order"""
	try:
		# Debug: Log the incoming request
		logger.info(f"Creating PO - category field exists: {hasattr(purchase_order_request, 'category')}")
		logger.info(f"Creating PO - category value: {getattr(purchase_order_request, 'category', 'NOT_FOUND')}")
		logger.info(f"Creating PO - request dict: {purchase_order_request.model_dump()}")
		
		# Handle status - use provided status or default to DRAFT
		status = purchase_order_request.status
		if status is None:
			status = PurchaseOrderStatusEnum.DRAFT
		
		# PO number will be auto-generated in create_purchase_order if not provided
		po_dto = PurchaseOrderDTO(
			po_number=purchase_order_request.po_number if purchase_order_request.po_number else None,
			sn_number=purchase_order_request.sn_number,
			order_date=purchase_order_request.order_date,
			total_amount=purchase_order_request.total_amount,
			currency=purchase_order_request.currency,
			items=purchase_order_request.items,
			notes=purchase_order_request.notes,
			status=status,
			tenant_id=tenant_id,
			# Ship-to information (stored directly)
			ship_to_name=purchase_order_request.ship_to_name,
			ship_to_street_address=purchase_order_request.ship_to_street_address,
			ship_to_city=purchase_order_request.ship_to_city,
			ship_to_state=purchase_order_request.ship_to_state,
			ship_to_postal_code=purchase_order_request.ship_to_postal_code,
			ship_to_country=purchase_order_request.ship_to_country,
			ship_to_contact_name=purchase_order_request.ship_to_contact_name,
			ship_to_contact_phone=purchase_order_request.ship_to_contact_phone,
			ship_to_department=purchase_order_request.ship_to_department,
			category=purchase_order_request.category,
		)

		created_po = await po_manager.create_purchase_order(
			purchase_order=po_dto,
			user=current_user,
		)

		return schemas.PurchaseOrderResponse(
			id=created_po.id or 0,
			po_number=created_po.po_number,
			sn_number=created_po.sn_number,
			order_date=created_po.order_date,
			total_amount=created_po.total_amount,
			currency=created_po.currency,
			items=created_po.items,
			notes=created_po.notes,
			status=created_po.status,
			tenant_id=created_po.tenant_id,
			# Ship-to information
			ship_to_name=created_po.ship_to_name,
			ship_to_street_address=created_po.ship_to_street_address,
			ship_to_city=created_po.ship_to_city,
			ship_to_state=created_po.ship_to_state,
			ship_to_postal_code=created_po.ship_to_postal_code,
			ship_to_country=created_po.ship_to_country,
			ship_to_contact_name=created_po.ship_to_contact_name,
			ship_to_contact_phone=created_po.ship_to_contact_phone,
			ship_to_department=created_po.ship_to_department,
			category=created_po.category,
			created_by=created_po.created_by,
			created_at=created_po.created_at.isoformat() if created_po.created_at else datetime.now().isoformat(),
			updated_at=created_po.updated_at.isoformat() if created_po.updated_at else datetime.now().isoformat(),
		)
	except (exceptions.UserNotAuthorizedForTenantError, exceptions.PurchaseOrderNotFoundError):
		raise
	except Exception as e:
		logger.exception("Error creating purchase order")
		raise HTTPException(status_code=500, detail=f"Ошибка при создании purchase order: {str(e)}")


@router.get("/", response_model=List[schemas.PurchaseOrderResponse])
async def get_purchase_orders(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> List[schemas.PurchaseOrderResponse]:
	"""Gets all purchase orders for tenant"""
	try:
		pos = await po_manager.get_purchase_orders_by_tenant(
			tenant_id=tenant_id,
			user=current_user,
		)

		# Return POs with vendor and address data directly (no need to fetch presets)
		result = []
		for po in pos:
			result.append(
				schemas.PurchaseOrderResponse(
					id=po.id or 0,
					po_number=po.po_number,
					sn_number=po.sn_number,
					order_date=po.order_date,
					total_amount=po.total_amount,
					currency=po.currency,
					items=po.items,
					notes=po.notes,
					status=po.status,
					tenant_id=po.tenant_id,
					# Ship-to information (stored directly)
					ship_to_name=po.ship_to_name,
					ship_to_street_address=po.ship_to_street_address,
					ship_to_city=po.ship_to_city,
					ship_to_state=po.ship_to_state,
					ship_to_postal_code=po.ship_to_postal_code,
					ship_to_country=po.ship_to_country,
					ship_to_contact_name=po.ship_to_contact_name,
					ship_to_contact_phone=po.ship_to_contact_phone,
					ship_to_department=po.ship_to_department,
					category=po.category,
					created_by=po.created_by,
					created_at=po.created_at.isoformat() if po.created_at else datetime.now().isoformat(),
					updated_at=po.updated_at.isoformat() if po.updated_at else datetime.now().isoformat(),
				)
			)
		return result
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.exception("Error getting purchase orders")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении purchase orders: {str(e)}")


# Vendor Preset endpoints - MUST be before /{purchase_order_id} route
# Address Preset endpoints - MUST be before /{purchase_order_id} route
@router.get("/address-presets", response_model=List[schemas.AddressPresetResponse])
async def get_address_presets(
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> List[schemas.AddressPresetResponse]:
	"""Gets all address presets for tenant"""
	try:
		aps = await po_manager.get_address_presets_by_tenant(
			tenant_id=tenant_id,
			user=current_user,
		)

		return [
			schemas.AddressPresetResponse(
				id=ap.id or 0,
				name=ap.name,
				company_name=ap.company_name,
				street_address=ap.street_address,
				city=ap.city,
				state=ap.state,
				postal_code=ap.postal_code,
				country=ap.country,
				contact_name=ap.contact_name,
				contact_phone=ap.contact_phone,
				department=ap.department,
				tenant_id=ap.tenant_id,
				created_at=ap.created_at.isoformat() if ap.created_at else datetime.now().isoformat(),
				updated_at=ap.updated_at.isoformat() if ap.updated_at else datetime.now().isoformat(),
			)
			for ap in aps
		]
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.exception("Error getting address presets")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении address presets: {str(e)}")


@router.post("/address-presets", response_model=schemas.AddressPresetResponse)
async def create_address_preset(
	address_preset_request: schemas.CreateAddressPresetRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.AddressPresetResponse:
	"""Creates a new address preset"""
	try:
		ap_dto = AddressPresetDTO(
			name=address_preset_request.name,
			company_name=address_preset_request.company_name,
			street_address=address_preset_request.street_address,
			city=address_preset_request.city,
			state=address_preset_request.state,
			postal_code=address_preset_request.postal_code,
			country=address_preset_request.country,
			contact_name=address_preset_request.contact_name,
			contact_phone=address_preset_request.contact_phone,
			department=address_preset_request.department,
			tenant_id=tenant_id,
		)

		created_ap = await po_manager.create_address_preset(
			address_preset=ap_dto,
			user=current_user,
		)

		return schemas.AddressPresetResponse(
			id=created_ap.id or 0,
			name=created_ap.name,
			company_name=created_ap.company_name,
			street_address=created_ap.street_address,
			city=created_ap.city,
			state=created_ap.state,
			postal_code=created_ap.postal_code,
			country=created_ap.country,
			contact_name=created_ap.contact_name,
			contact_phone=created_ap.contact_phone,
			department=created_ap.department,
			tenant_id=created_ap.tenant_id,
			created_at=created_ap.created_at.isoformat() if created_ap.created_at else datetime.now().isoformat(),
			updated_at=created_ap.updated_at.isoformat() if created_ap.updated_at else datetime.now().isoformat(),
		)
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except Exception as e:
		logger.exception("Error creating address preset")
		raise HTTPException(status_code=500, detail=f"Ошибка при создании address preset: {str(e)}")


@router.put("/address-presets/{address_preset_id}", response_model=schemas.AddressPresetResponse)
async def update_address_preset(
	address_preset_id: int,
	address_preset_request: schemas.UpdateAddressPresetRequest,
	tenant_id: Annotated[int, Query(..., description="ID tenant")],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.AddressPresetResponse:
	"""Updates an existing address preset"""
	try:
		# Get existing preset, build DTO, and update all within a single transaction
		async with po_manager.uow:
			existing_ap = await po_manager.uow.address_presets.get(address_preset_id)
			if not existing_ap:
				raise HTTPException(status_code=404, detail="Address preset not found")

			# Check user access to tenant
			if not po_manager.check_user_has_access_to_tenant(current_user, existing_ap.tenant_id):
				raise exceptions.UserNotAuthorizedForTenantError

			# Build DTO with only provided fields
			ap_dto = AddressPresetDTO(
				name=address_preset_request.name if address_preset_request.name is not None else existing_ap.name,
				company_name=address_preset_request.company_name if address_preset_request.company_name is not None else existing_ap.company_name,
				street_address=address_preset_request.street_address if address_preset_request.street_address is not None else existing_ap.street_address,
				city=address_preset_request.city if address_preset_request.city is not None else existing_ap.city,
				state=address_preset_request.state if address_preset_request.state is not None else existing_ap.state,
				postal_code=address_preset_request.postal_code if address_preset_request.postal_code is not None else existing_ap.postal_code,
				country=address_preset_request.country if address_preset_request.country is not None else existing_ap.country,
				contact_name=address_preset_request.contact_name if address_preset_request.contact_name is not None else existing_ap.contact_name,
				contact_phone=address_preset_request.contact_phone if address_preset_request.contact_phone is not None else existing_ap.contact_phone,
				department=address_preset_request.department if address_preset_request.department is not None else existing_ap.department,
				tenant_id=existing_ap.tenant_id,
			)
			ap_dto.id = address_preset_id

			updated_ap = await po_manager.uow.address_presets.update(ap_dto)
			await po_manager.uow.commit()

		return schemas.AddressPresetResponse(
			id=updated_ap.id or 0,
			name=updated_ap.name,
			company_name=updated_ap.company_name,
			street_address=updated_ap.street_address,
			city=updated_ap.city,
			state=updated_ap.state,
			postal_code=updated_ap.postal_code,
			country=updated_ap.country,
			contact_name=updated_ap.contact_name,
			contact_phone=updated_ap.contact_phone,
			department=updated_ap.department,
			tenant_id=updated_ap.tenant_id,
			created_at=updated_ap.created_at.isoformat() if updated_ap.created_at else datetime.now().isoformat(),
			updated_at=updated_ap.updated_at.isoformat() if updated_ap.updated_at else datetime.now().isoformat(),
		)
	except exceptions.UserNotAuthorizedForTenantError:
		raise
	except HTTPException:
		raise
	except Exception as e:
		logger.exception("Error updating address preset")
		raise HTTPException(status_code=500, detail=f"Ошибка при обновлении address preset: {str(e)}")


@router.get("/{purchase_order_id}", response_model=schemas.PurchaseOrderResponse)
async def get_purchase_order(
	purchase_order_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderResponse:
	"""Gets purchase order by ID"""
	try:
		po = await po_manager.get_purchase_order(
			purchase_order_id=purchase_order_id,
			user=current_user,
		)
		if not po:
			raise exceptions.PurchaseOrderNotFoundError

		return schemas.PurchaseOrderResponse(
			id=po.id or 0,
			po_number=po.po_number,
			sn_number=po.sn_number,
			order_date=po.order_date,
			total_amount=po.total_amount,
			currency=po.currency,
			items=po.items,
			notes=po.notes,
			status=po.status,
			tenant_id=po.tenant_id,
			# Ship-to information (stored directly)
			ship_to_name=po.ship_to_name,
			ship_to_street_address=po.ship_to_street_address,
			ship_to_city=po.ship_to_city,
			ship_to_state=po.ship_to_state,
			ship_to_postal_code=po.ship_to_postal_code,
			ship_to_country=po.ship_to_country,
			ship_to_contact_name=po.ship_to_contact_name,
			ship_to_contact_phone=po.ship_to_contact_phone,
			ship_to_department=po.ship_to_department,
			category=po.category,
			created_by=po.created_by,
			created_at=po.created_at.isoformat() if po.created_at else datetime.now().isoformat(),
			updated_at=po.updated_at.isoformat() if po.updated_at else datetime.now().isoformat(),
		)
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting purchase order")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении purchase order: {str(e)}")


@router.put("/{purchase_order_id}", response_model=schemas.PurchaseOrderResponse)
async def update_purchase_order(
	purchase_order_id: int,
	purchase_order_request: schemas.UpdatePurchaseOrderRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderResponse:
	"""Updates purchase order"""
	try:
		# Get existing PO to preserve fields
		existing_po = await po_manager.get_purchase_order(
			purchase_order_id=purchase_order_id,
			user=current_user,
		)
		if not existing_po:
			raise exceptions.PurchaseOrderNotFoundError

		# Only allow editing if PO is in DRAFT or PENDING_APPROVAL status
		if existing_po.status not in (PurchaseOrderStatusEnum.DRAFT, PurchaseOrderStatusEnum.PENDING_APPROVAL):
			raise HTTPException(
				status_code=400, 
				detail=f"Cannot edit purchase orders with status {existing_po.status.value}. Only DRAFT and PENDING_APPROVAL purchase orders can be edited."
			)
		
		# Create DTO with updated fields - PO number cannot be changed
		# Preserve created_at and created_by from existing PO
		po_dto = PurchaseOrderDTO(
			id=purchase_order_id,
			po_number=existing_po.po_number,  # Always preserve original PO number
			sn_number=purchase_order_request.sn_number if purchase_order_request.sn_number is not None else existing_po.sn_number,
			order_date=purchase_order_request.order_date or existing_po.order_date,
			total_amount=purchase_order_request.total_amount or existing_po.total_amount,
			currency=purchase_order_request.currency or existing_po.currency,
			items=purchase_order_request.items if purchase_order_request.items is not None else existing_po.items,
			notes=purchase_order_request.notes if purchase_order_request.notes is not None else existing_po.notes,
			status=purchase_order_request.status if purchase_order_request.status is not None else existing_po.status,
			tenant_id=existing_po.tenant_id,
			# Ship-to information (stored directly)
			ship_to_name=purchase_order_request.ship_to_name if purchase_order_request.ship_to_name is not None else existing_po.ship_to_name,
			ship_to_street_address=purchase_order_request.ship_to_street_address if purchase_order_request.ship_to_street_address is not None else existing_po.ship_to_street_address,
			ship_to_city=purchase_order_request.ship_to_city if purchase_order_request.ship_to_city is not None else existing_po.ship_to_city,
			ship_to_state=purchase_order_request.ship_to_state if purchase_order_request.ship_to_state is not None else existing_po.ship_to_state,
			ship_to_postal_code=purchase_order_request.ship_to_postal_code if purchase_order_request.ship_to_postal_code is not None else existing_po.ship_to_postal_code,
			ship_to_country=purchase_order_request.ship_to_country if purchase_order_request.ship_to_country is not None else existing_po.ship_to_country,
			ship_to_contact_name=purchase_order_request.ship_to_contact_name if purchase_order_request.ship_to_contact_name is not None else existing_po.ship_to_contact_name,
			ship_to_contact_phone=purchase_order_request.ship_to_contact_phone if purchase_order_request.ship_to_contact_phone is not None else existing_po.ship_to_contact_phone,
			ship_to_department=purchase_order_request.ship_to_department if purchase_order_request.ship_to_department is not None else existing_po.ship_to_department,
			category=purchase_order_request.category if purchase_order_request.category is not None else existing_po.category,
			created_by=existing_po.created_by,
			created_at=existing_po.created_at,  # Preserve created_at
		)

		updated_po = await po_manager.update_purchase_order(
			purchase_order_id=purchase_order_id,
			purchase_order=po_dto,
			user=current_user,
			comment=purchase_order_request.comment,
		)

		return schemas.PurchaseOrderResponse(
			id=updated_po.id or 0,
			po_number=updated_po.po_number,
			sn_number=updated_po.sn_number,
			order_date=updated_po.order_date,
			total_amount=updated_po.total_amount,
			currency=updated_po.currency,
			items=updated_po.items,
			notes=updated_po.notes,
			status=updated_po.status,
			tenant_id=updated_po.tenant_id,
			# Ship-to information (stored directly)
			ship_to_name=updated_po.ship_to_name,
			ship_to_street_address=updated_po.ship_to_street_address,
			ship_to_city=updated_po.ship_to_city,
			ship_to_state=updated_po.ship_to_state,
			ship_to_postal_code=updated_po.ship_to_postal_code,
			ship_to_country=updated_po.ship_to_country,
			ship_to_contact_name=updated_po.ship_to_contact_name,
			ship_to_contact_phone=updated_po.ship_to_contact_phone,
			ship_to_department=updated_po.ship_to_department,
			category=updated_po.category,
			created_by=updated_po.created_by,
			created_at=updated_po.created_at.isoformat() if updated_po.created_at else datetime.now().isoformat(),
			updated_at=updated_po.updated_at.isoformat() if updated_po.updated_at else datetime.now().isoformat(),
		)
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error updating purchase order")
		raise HTTPException(status_code=500, detail=f"Ошибка при обновлении purchase order: {str(e)}")


@router.delete("/{purchase_order_id}")
async def delete_purchase_order(
	purchase_order_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> dict[str, str]:
	"""Deletes purchase order by ID"""
	try:
		await po_manager.delete_purchase_order(
			purchase_order_id=purchase_order_id,
			user=current_user,
		)
		return {"message": "Purchase order deleted successfully"}
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError, exceptions.PurchaseOrderNotDeletableError):
		raise
	except Exception as e:
		logger.exception("Error deleting purchase order")
		raise HTTPException(status_code=500, detail=f"Ошибка при удалении purchase order: {str(e)}")


@router.get("/{purchase_order_id}/history", response_model=List[schemas.PurchaseOrderHistoryResponse])
async def get_purchase_order_history(
	purchase_order_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> List[schemas.PurchaseOrderHistoryResponse]:
	"""Gets purchase order history"""
	from serving.user.service_layer.uow import SqlAlchemyUoW as UserSqlAlchemyUoW
	
	try:
		history = await po_manager.get_purchase_order_history(
			purchase_order_id=purchase_order_id,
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
			schemas.PurchaseOrderHistoryResponse(
				id=h.id or 0,
				purchase_order_id=h.purchase_order_id,
				old_status=h.old_status,
				new_status=h.new_status,
				user_id=h.user_id,
				user_name=user_map.get(h.user_id) if h.user_id else None,
				comment=h.comment,
				update_date=h.update_date.isoformat() if h.update_date else datetime.now().isoformat(),
			)
			for h in history
		]
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting purchase order history")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении истории purchase order: {str(e)}")


@router.post("/{purchase_order_id}/approve", response_model=schemas.PurchaseOrderResponse)
async def approve_purchase_order(
	purchase_order_id: int,
	request: schemas.ApproveRejectPurchaseOrderRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderResponse:
	"""Approves a purchase order - only ADMIN or FINANCE_MANAGER can approve"""
	try:
		approved_po = await po_manager.approve_purchase_order(
			purchase_order_id=purchase_order_id,
			user=current_user,
			comment=request.comment,
		)

		return schemas.PurchaseOrderResponse(
			id=approved_po.id or 0,
			po_number=approved_po.po_number,
			sn_number=approved_po.sn_number,
			order_date=approved_po.order_date,
			total_amount=approved_po.total_amount,
			currency=approved_po.currency,
			items=approved_po.items,
			notes=approved_po.notes,
			status=approved_po.status,
			tenant_id=approved_po.tenant_id,
			# Ship-to information (stored directly)
			ship_to_name=approved_po.ship_to_name,
			ship_to_street_address=approved_po.ship_to_street_address,
			ship_to_city=approved_po.ship_to_city,
			ship_to_state=approved_po.ship_to_state,
			ship_to_postal_code=approved_po.ship_to_postal_code,
			ship_to_country=approved_po.ship_to_country,
			ship_to_contact_name=approved_po.ship_to_contact_name,
			ship_to_contact_phone=approved_po.ship_to_contact_phone,
			ship_to_department=approved_po.ship_to_department,
			category=approved_po.category,
			created_by=approved_po.created_by,
			created_at=approved_po.created_at.isoformat() if approved_po.created_at else datetime.now().isoformat(),
			updated_at=approved_po.updated_at.isoformat() if approved_po.updated_at else datetime.now().isoformat(),
		)
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except ValueError as e:
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception("Error approving purchase order")
		raise HTTPException(status_code=500, detail=f"Ошибка при одобрении purchase order: {str(e)}")


@router.post("/{purchase_order_id}/reject", response_model=schemas.PurchaseOrderResponse)
async def reject_purchase_order(
	purchase_order_id: int,
	request: schemas.ApproveRejectPurchaseOrderRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderResponse:
	"""Rejects a purchase order - only ADMIN or FINANCE_MANAGER can reject"""
	try:
		rejected_po = await po_manager.reject_purchase_order(
			purchase_order_id=purchase_order_id,
			user=current_user,
			comment=request.comment,
		)

		return schemas.PurchaseOrderResponse(
			id=rejected_po.id or 0,
			po_number=rejected_po.po_number,
			sn_number=rejected_po.sn_number,
			order_date=rejected_po.order_date,
			total_amount=rejected_po.total_amount,
			currency=rejected_po.currency,
			items=rejected_po.items,
			notes=rejected_po.notes,
			status=rejected_po.status,
			tenant_id=rejected_po.tenant_id,
			# Ship-to information (stored directly)
			ship_to_name=rejected_po.ship_to_name,
			ship_to_street_address=rejected_po.ship_to_street_address,
			ship_to_city=rejected_po.ship_to_city,
			ship_to_state=rejected_po.ship_to_state,
			ship_to_postal_code=rejected_po.ship_to_postal_code,
			ship_to_country=rejected_po.ship_to_country,
			ship_to_contact_name=rejected_po.ship_to_contact_name,
			ship_to_contact_phone=rejected_po.ship_to_contact_phone,
			ship_to_department=rejected_po.ship_to_department,
			category=rejected_po.category,
			created_by=rejected_po.created_by,
			created_at=rejected_po.created_at.isoformat() if rejected_po.created_at else datetime.now().isoformat(),
			updated_at=rejected_po.updated_at.isoformat() if rejected_po.updated_at else datetime.now().isoformat(),
		)
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except ValueError as e:
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception("Error rejecting purchase order")
		raise HTTPException(status_code=500, detail=f"Ошибка при отклонении purchase order: {str(e)}")


@router.get("/{purchase_order_id}/files", response_model=List[schemas.PurchaseOrderFileResponse])
async def get_purchase_order_files(
	purchase_order_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> List[schemas.PurchaseOrderFileResponse]:
	"""Gets all files for a purchase order"""
	try:
		files = await po_manager.get_purchase_order_files(
			purchase_order_id=purchase_order_id,
			user=current_user,
		)
		return [
			schemas.PurchaseOrderFileResponse(
				id=file.id or 0,
				purchase_order_id=file.purchase_order_id,
				file_url=file.file_url,
				file_type=file.file_type,
				source=file.source,
				uploaded_date=file.uploaded_date.isoformat() if file.uploaded_date else datetime.now().isoformat(),
			)
			for file in files
		]
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting purchase order files")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении файлов purchase order: {str(e)}")


@router.post("/{purchase_order_id}/files", response_model=schemas.PurchaseOrderFileResponse)
async def create_purchase_order_file(
	purchase_order_id: int,
	file: Annotated[UploadFile, File(...)],
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderFileResponse:
	"""Uploads a file for a purchase order to MinIO and creates a record"""
	try:
		# Read file data
		file_data = await file.read()
		
		if not file.filename:
			raise HTTPException(status_code=400, detail="File name is required")
		
		# Create file record and upload to MinIO
		file_dto = await po_manager.create_purchase_order_file(
			purchase_order_id=purchase_order_id,
			file_data=file_data,
			file_name=file.filename,
			content_type=file.content_type,
			user=current_user,
		)
		
		return schemas.PurchaseOrderFileResponse(
			id=file_dto.id or 0,
			purchase_order_id=file_dto.purchase_order_id,
			file_url=file_dto.file_url,
			file_type=file_dto.file_type,
			source=file_dto.source,
			uploaded_date=file_dto.uploaded_date.isoformat() if file_dto.uploaded_date else datetime.now().isoformat(),
		)
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError, HTTPException):
		raise
	except ValueError as e:
		# Handle validation errors (e.g., PO status is APPROVED or REJECTED)
		logger.warning(f"Validation error uploading file: {str(e)}")
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception(f"Error creating purchase order file: {type(e).__name__}")
		# Don't include the full exception message as it might contain binary data
		raise HTTPException(status_code=500, detail="Ошибка при создании файла purchase order")


@router.delete("/files/{file_id}")
async def delete_purchase_order_file(
	file_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> dict:
	"""Deletes a purchase order file from MinIO and database"""
	try:
		await po_manager.delete_purchase_order_file(
			file_id=file_id,
			user=current_user,
		)
		return {"message": "File deleted successfully"}
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error deleting purchase order file")
		raise HTTPException(status_code=500, detail=f"Ошибка при удалении файла purchase order: {str(e)}")


@router.get("/files/{file_path:path}")
async def get_purchase_order_file(
	file_path: str,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
	minio_client: MinIOClient = Depends(lambda: MinIOClient()),
) -> StreamingResponse:
	"""Gets a file from MinIO by path"""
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
		if not po_manager.check_user_has_access_to_tenant(current_user, tenant_id):
			raise exceptions.UserNotAuthorizedForTenantError
		
		# Get file from MinIO
		file_data = await minio_client.get_file(file_path)
		
		# Determine content type by extension
		content_type = "application/pdf"
		if file_path.lower().endswith((".png", ".jpg", ".jpeg")):
			content_type = "image/jpeg" if file_path.lower().endswith(".jpg") else "image/png"
		elif file_path.lower().endswith(".pdf"):
			content_type = "application/pdf"
		
		return StreamingResponse(
			io.BytesIO(file_data),
			media_type=content_type,
			headers={"Content-Disposition": f'inline; filename="{file_path.split("/")[-1]}"'},
		)
	except (exceptions.UserNotAuthorizedForTenantError, HTTPException):
		raise
	except Exception as e:
		logger.exception("Error getting purchase order file")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении файла purchase order: {str(e)}")


@router.get("/{purchase_order_id}/linked-invoices", response_model=List[schemas.PurchaseOrderInvoiceResponse])
async def get_linked_invoices(
	purchase_order_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> List[schemas.PurchaseOrderInvoiceResponse]:
	"""Gets all linked invoices for a purchase order"""
	try:
		links = await po_manager.get_linked_invoices(
			purchase_order_id=purchase_order_id,
			user=current_user,
		)
		return [
			schemas.PurchaseOrderInvoiceResponse(
				id=link["id"],
				purchase_order_id=link["purchase_order_id"],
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
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error getting linked invoices")
		raise HTTPException(status_code=500, detail=f"Ошибка при получении связанных invoices: {str(e)}")


@router.post("/{purchase_order_id}/linked-invoices", response_model=schemas.PurchaseOrderInvoiceResponse)
async def link_invoice(
	purchase_order_id: int,
	request: schemas.LinkInvoiceRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> schemas.PurchaseOrderInvoiceResponse:
	"""Links an invoice to a purchase order"""
	try:
		link = await po_manager.link_invoice(
			purchase_order_id=purchase_order_id,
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
		
		return schemas.PurchaseOrderInvoiceResponse(
			id=link.id or 0,
			purchase_order_id=link.purchase_order_id,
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
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except ValueError as e:
		# Handle validation errors (e.g., invoice status not APPROVED or PAID)
		logger.warning(f"Validation error linking invoice: {str(e)}")
		raise HTTPException(status_code=400, detail=str(e))
	except Exception as e:
		logger.exception("Error linking invoice")
		raise HTTPException(status_code=500, detail=f"Ошибка при связывании invoice: {str(e)}")


@router.delete("/{purchase_order_id}/linked-invoices/{invoice_id}")
async def unlink_invoice(
	purchase_order_id: int,
	invoice_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	po_manager: PurchaseOrderManager = Depends(PurchaseOrderManager),
) -> dict:
	"""Unlinks an invoice from a purchase order"""
	try:
		await po_manager.unlink_invoice(
			purchase_order_id=purchase_order_id,
			invoice_id=invoice_id,
			user=current_user,
		)
		return {"message": "Invoice unlinked successfully"}
	except (exceptions.PurchaseOrderNotFoundError, exceptions.UserNotAuthorizedForTenantError):
		raise
	except Exception as e:
		logger.exception("Error unlinking invoice")
		raise HTTPException(status_code=500, detail=f"Ошибка при отвязывании invoice: {str(e)}")

