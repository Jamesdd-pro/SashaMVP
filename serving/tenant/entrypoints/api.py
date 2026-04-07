from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm

from serving.context import get_context
from serving.user.entrypoints.schemas import UserResponse
from serving.tenant.entrypoints import schemas
from serving.user.service_layer.manager import UserManager
from serving.tenant.service_layer.manager import TenantManager
from serving.logging_setup import get_logger

logger = get_logger()

router = APIRouter(prefix="/tenants")


@router.post("/")
async def create_tenant(
	tenant_data: schemas.CreateTenantRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> schemas.TenantResponse:
	ctx = get_context()
	logger.info(f"Context in create_tenant: {ctx}")
	tenant = await tenant_manager.create_tenant(current_user.id, tenant_data)
	return schemas.TenantResponse(
		id=tenant.id,
		name=tenant.name,
		is_active=tenant.is_active,
	)


# @router.get("/")
# async def get_tenants(
# 	current_user: Annotated[schemas.UserResponse, Depends(UserManager.get_current_user)],
# ) -> schemas.UserResponse:
# 	ctx = get_context()
# 	ctx.tenant_id = 123
# 	logger.info(f"Context in get_current_user: {ctx}")
# 	return current_user


@router.get("/{tenant_id}/participants")
async def get_tenant_participants(
	tenant_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> list[schemas.ParticipantResponse]:
	ctx = get_context()
	logger.info(f"Context in get_tenant_participants: {ctx}")
	participations_data = await tenant_manager.get_tenant_participants(tenant_id)
	return [
		schemas.ParticipantResponse(
			id=p["id"],
			tenant_id=p["tenant_id"],
			user_id=p["user_id"],
			role=p["role"],
			user=schemas.ParticipantUserResponse(
				id=p["user"]["id"],
				full_name=p["user"]["full_name"],
				email=p["user"]["email"],
				role=p["user"]["role"],
				is_active=p["user"]["is_active"],
			),
		)
		for p in participations_data
	]


@router.post("/{tenant_id}/participants")
async def invite_user_to_tenant(
	tenant_id: int,
	user_data: schemas.InviteUserRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> schemas.InviteUserResponse:
	ctx = get_context()
	logger.info(f"Context in invite_user_to_tenant: {ctx}")
	participant_data = await tenant_manager.invite_user_to_tenant(tenant_id, user_data)
	participant = schemas.ParticipantResponse(
		id=participant_data["id"],
		tenant_id=participant_data["tenant_id"],
		user_id=participant_data["user_id"],
		role=participant_data["role"],
		user=schemas.ParticipantUserResponse(
			id=participant_data["user"]["id"],
			full_name=participant_data["user"]["full_name"],
			email=participant_data["user"]["email"],
			role=participant_data["user"]["role"],
			is_active=participant_data["user"]["is_active"],
		),
	)
	return schemas.InviteUserResponse(
		message="User invited successfully",
		status_code=201,
		participant=participant,
	)


@router.patch("/{tenant_id}/participants/{participation_id}")
async def update_participant_role(
	tenant_id: int,
	participation_id: int,
	role_data: schemas.UpdateParticipantRoleRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> schemas.UpdateParticipantRoleResponse:
	ctx = get_context()
	logger.info(f"Context in update_participant_role: {ctx}")
	
	# Check if user is admin by checking their participations
	if not current_user.participations:
		from serving.tenant.service_layer import exceptions as tenant_exceptions
		raise tenant_exceptions.UserNotAuthorizedError
	
	participant_data = await tenant_manager.update_participant_role(
		participation_id,
		tenant_id,
		role_data.role,
		current_user.id,
		current_user.participations,
	)
	
	participant = schemas.ParticipantResponse(
		id=participant_data["id"],
		tenant_id=participant_data["tenant_id"],
		user_id=participant_data["user_id"],
		role=participant_data["role"],
		user=schemas.ParticipantUserResponse(
			id=participant_data["user"]["id"],
			full_name=participant_data["user"]["full_name"],
			email=participant_data["user"]["email"],
			role=participant_data["user"]["role"],
			is_active=participant_data["user"]["is_active"],
		),
	)
	
	return schemas.UpdateParticipantRoleResponse(
		message="Role updated successfully",
		status_code=200,
		participant=participant,
	)


@router.delete("/{tenant_id}/participants/{participation_id}")
async def remove_participant(
	tenant_id: int,
	participation_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
):
	ctx = get_context()
	logger.info(f"Context in remove_participant: {ctx}")
	
	# Check if user is admin by checking their participations
	if not current_user.participations:
		from serving.tenant.service_layer import exceptions as tenant_exceptions
		raise tenant_exceptions.UserNotAuthorizedError
	
	await tenant_manager.remove_participant(
		participation_id,
		tenant_id,
		current_user.id,
		current_user.participations,
	)
	
	return {"message": "Participant removed successfully", "status_code": 200}


@router.get("/{tenant_id}/features")
async def get_tenant_features(
	tenant_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> list[str]:
	"""Get enabled features for a tenant"""
	ctx = get_context()
	logger.info(f"Context in get_tenant_features: {ctx}")

	# Check if user has access to this tenant
	user_tenant_ids = [p.tenant_id for p in current_user.participations or []]
	if tenant_id not in user_tenant_ids:
		from serving.tenant.service_layer import exceptions as tenant_exceptions
		raise tenant_exceptions.UserNotAuthorizedError

	features = await tenant_manager.get_tenant_features(tenant_id)
	return features


@router.post("/demo-hotel/join")
async def join_demo_hotel(
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> dict:
	"""Add current user to Demo Hotel"""
	ctx = get_context()
	logger.info(f"Context in join_demo_hotel: {ctx}")
	
	result = await tenant_manager.add_current_user_to_demo_hotel(current_user.id)
	return result


# Email Mapping endpoints
@router.get("/{tenant_id}/email-mappings")
async def get_email_mappings(
	tenant_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> list[schemas.EmailMappingResponse]:
	"""Get all email mappings for a tenant"""
	# Check if user has access to this tenant
	user_tenant_ids = [p.tenant_id for p in current_user.participations or []]
	if tenant_id not in user_tenant_ids:
		from serving.tenant.service_layer import exceptions as tenant_exceptions
		raise tenant_exceptions.UserNotAuthorizedError

	mappings = await tenant_manager.get_email_mappings(tenant_id)
	return [
		schemas.EmailMappingResponse(
			id=m.id,
			tenant_id=m.tenant_id,
			sender_email=m.sender_email,
			description=m.description,
			is_active=m.is_active,
			created_at=m.created_at.isoformat() if m.created_at else None,
			updated_at=m.updated_at.isoformat() if m.updated_at else None,
		)
		for m in mappings
	]


@router.post("/{tenant_id}/email-mappings")
async def create_email_mapping(
	tenant_id: int,
	mapping_data: schemas.CreateEmailMappingRequest,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> schemas.CreateEmailMappingResponse:
	"""Create a new email mapping for a tenant"""
	from serving.tenant.service_layer import exceptions as tenant_exceptions
	from serving.tenant.entrypoints import exceptions as http_exceptions
	from serving.tenant.dto.schemas import TenantRoleEnum
	
	# Check if user has access to this tenant and is admin
	user_participation = None
	for p in current_user.participations or []:
		if p.tenant_id == tenant_id:
			user_participation = p
			break
	
	if not user_participation:
		raise http_exceptions.UserNotAuthorizedError
	
	# Only admins can create email mappings
	if user_participation.role != TenantRoleEnum.ADMIN:
		raise http_exceptions.UserNotAuthorizedError

	try:
		mapping = await tenant_manager.create_email_mapping(
			tenant_id=tenant_id,
			sender_email=mapping_data.sender_email,
			description=mapping_data.description,
		)
	except tenant_exceptions.EmailMappingAlreadyExistsError as e:
		raise http_exceptions.EmailMappingAlreadyExistsError(str(e))
	
	return schemas.CreateEmailMappingResponse(
		message="Email mapping created successfully",
		status_code=201,
		mapping=schemas.EmailMappingResponse(
			id=mapping.id,
			tenant_id=mapping.tenant_id,
			sender_email=mapping.sender_email,
			description=mapping.description,
			is_active=mapping.is_active,
			created_at=mapping.created_at.isoformat() if mapping.created_at else None,
			updated_at=mapping.updated_at.isoformat() if mapping.updated_at else None,
		),
	)


@router.delete("/{tenant_id}/email-mappings/{mapping_id}")
async def delete_email_mapping(
	tenant_id: int,
	mapping_id: int,
	current_user: Annotated[UserResponse, Depends(UserManager.get_current_user)],
	tenant_manager: TenantManager = Depends(TenantManager),
) -> dict:
	"""Delete an email mapping"""
	from serving.tenant.service_layer import exceptions as tenant_exceptions
	from serving.tenant.entrypoints import exceptions as http_exceptions
	from serving.tenant.dto.schemas import TenantRoleEnum
	
	# Check if user has access to this tenant and is admin
	user_participation = None
	for p in current_user.participations or []:
		if p.tenant_id == tenant_id:
			user_participation = p
			break
	
	if not user_participation:
		raise http_exceptions.UserNotAuthorizedError
	
	# Only admins can delete email mappings
	if user_participation.role != TenantRoleEnum.ADMIN:
		raise http_exceptions.UserNotAuthorizedError

	try:
		await tenant_manager.delete_email_mapping(tenant_id, mapping_id)
	except tenant_exceptions.EmailMappingNotFoundError:
		raise http_exceptions.EmailMappingNotFoundError
	except tenant_exceptions.UserNotAuthorizedError:
		raise http_exceptions.UserNotAuthorizedError
	
	return {"message": "Email mapping deleted successfully", "status_code": 200}



