from typing import Annotated

from fastapi import Depends

from serving import utils
from serving.config import settings
from serving.tenant.dto.schemas import TenantDTO, ParticipationDTO, TenantRoleEnum
from serving.user.dto.schemas import UserDTO, RoleEnum
from serving.tenant.entrypoints import schemas
from serving.tenant.service_layer import exceptions
from serving.tenant.service_layer.uow import SqlAlchemyUoW
from serving.user.service_layer.uow import SqlAlchemyUoW as UserSqlAlchemyUoW
from serving.logging_setup import get_logger

logger = get_logger()


class TenantManager:
	def __init__(self) -> None:
		super().__init__()
		self.uow = SqlAlchemyUoW()

	async def create_tenant(
		self,
		user_id: int,
		tenant_data: schemas.CreateTenantRequest,
	) -> TenantDTO:
		async with self.uow:
			tenant = await self.uow.tenants.get_by_name(tenant_data.name)
			if tenant:
				raise exceptions.TenantAlreadyExistsError
			tenant = TenantDTO(
				name=tenant_data.name,
				is_active=True,
			)
			await self.uow.tenants.add(tenant)
			await self.uow.commit()
			# Reload tenant from DB to get the generated ID
			created_tenant = await self.uow.tenants.get_by_name(tenant_data.name)
			if not created_tenant:
				raise exceptions.TenantNotFoundError
			
			# Create Participation with ADMIN role for the user who created the tenant
			participation = ParticipationDTO(
				tenant_id=created_tenant.id,
				user_id=user_id,
				role=TenantRoleEnum.ADMIN,
			)
			await self.uow.participations.add(participation)
			await self.uow.commit()
			
			return created_tenant

	async def get_tenant_participants(self, tenant_id: int) -> list[dict]:
		async with self.uow:
			participations = await self.uow.participations.get_by_tenant_id_with_user(tenant_id)
			# Convert ORM objects to dictionaries while still in session context
			result = []
			for p in participations:
				result.append({
					"id": p.id,
					"tenant_id": p.tenant_id,
					"user_id": p.user_id,
					"role": p.role,
					"user": {
						"id": p.user.id,
						"full_name": p.user.full_name,
						"email": p.user.email,
						"role": p.user.role,
						"is_active": p.user.is_active,
					},
				})
			return result

	async def invite_user_to_tenant(
		self,
		tenant_id: int,
		user_data: schemas.InviteUserRequest,
	) -> dict:
		# First, create the user
		async with UserSqlAlchemyUoW() as user_uow:
			# Check if user already exists
			existing_user = await user_uow.users.get(user_data.email)
			user_id: int
			
			if existing_user:
				# User exists, use existing user ID
				# Don't update password if user exists
				user_id = existing_user.id
			else:
				# Create new user
				new_user = UserDTO(
					full_name=user_data.full_name,
					email=user_data.email,
					hashed_password=utils.get_password_hash(user_data.password),
					is_active=True,
					role=RoleEnum.USER,
				)
				await user_uow.users.add(new_user)
				await user_uow.commit()
				
				# Reload user to get ID
				created_user = await user_uow.users.get(user_data.email)
				if not created_user or not created_user.id:
					raise exceptions.TenantNotFoundError  # Reuse exception, or create new one
				user_id = created_user.id
		
		# Then, create participation
		async with self.uow:
			# Check if participation already exists
			existing_participations = await self.uow.participations.get_by_tenant_id_with_user(tenant_id)
			for p in existing_participations:
				if p.user_id == user_id:
					# Participation already exists
					raise exceptions.ParticipantAlreadyExistsError
			
			# Create new participation
			participation = ParticipationDTO(
				tenant_id=tenant_id,
				user_id=user_id,
				role=user_data.role,
			)
			await self.uow.participations.add(participation)
			await self.uow.commit()
			
			# Reload participation with user to return
			participations = await self.uow.participations.get_by_tenant_id_with_user(tenant_id)
			new_participation = None
			for p in participations:
				if p.user_id == user_id and p.tenant_id == tenant_id:
					new_participation = p
					break
			
			if not new_participation:
				raise exceptions.TenantNotFoundError
			
			# Return as dict while still in session
			return {
				"id": new_participation.id,
				"tenant_id": new_participation.tenant_id,
				"user_id": new_participation.user_id,
				"role": new_participation.role,
				"user": {
					"id": new_participation.user.id,
					"full_name": new_participation.user.full_name,
					"email": new_participation.user.email,
					"role": new_participation.user.role,
					"is_active": new_participation.user.is_active,
				},
			}

	def check_user_is_admin(self, user_id: int, tenant_id: int, user_participations: list) -> bool:
		"""Check if user is admin of the tenant"""
		for p in user_participations:
			# user_participations are ParticipationResponse objects with tenant_id and role
			if hasattr(p, 'tenant_id') and hasattr(p, 'role'):
				if p.tenant_id == tenant_id and p.role == TenantRoleEnum.ADMIN:
					return True
			# Also handle dict-like access (if passed as dicts)
			elif isinstance(p, dict):
				if p.get('tenant_id') == tenant_id and p.get('role') == TenantRoleEnum.ADMIN:
					return True
		return False

	async def update_participant_role(
		self,
		participation_id: int,
		tenant_id: int,
		new_role: TenantRoleEnum,
		user_id: int,
		user_participations: list,
	) -> dict:
		# Check if user is admin of the tenant
		if not self.check_user_is_admin(user_id, tenant_id, user_participations):
			raise exceptions.UserNotAuthorizedError

		async with self.uow:
			# Get participation
			participation = await self.uow.participations.get_by_id(participation_id)
			if not participation:
				raise exceptions.ParticipantNotFoundError
			
			# Check that participation belongs to the tenant
			if participation.tenant_id != tenant_id:
				raise exceptions.TenantNotFoundError
			
			# Update role
			await self.uow.participations.update_role(participation_id, new_role)
			
			# Reload participation with user
			updated_participation = await self.uow.participations.get_by_id(participation_id)
			if not updated_participation:
				raise exceptions.ParticipantNotFoundError
			
			# Return as dict while still in session
			return {
				"id": updated_participation.id,
				"tenant_id": updated_participation.tenant_id,
				"user_id": updated_participation.user_id,
				"role": updated_participation.role,
				"user": {
					"id": updated_participation.user.id,
					"full_name": updated_participation.user.full_name,
					"email": updated_participation.user.email,
					"role": updated_participation.user.role,
					"is_active": updated_participation.user.is_active,
				},
			}

	async def remove_participant(
		self,
		participation_id: int,
		tenant_id: int,
		user_id: int,
		user_participations: list,
	) -> None:
		# Check if user is admin of the tenant
		if not self.check_user_is_admin(user_id, tenant_id, user_participations):
			raise exceptions.UserNotAuthorizedError

		async with self.uow:
			# Get participation to verify it exists and belongs to tenant
			participation = await self.uow.participations.get_by_id(participation_id)
			if not participation:
				raise exceptions.ParticipantNotFoundError
			
			# Check that participation belongs to the tenant
			if participation.tenant_id != tenant_id:
				raise exceptions.TenantNotFoundError
			
			# Prevent admin from removing themselves (optional - можно убрать если нужно)
			# if participation.user_id == user_id and participation.role == TenantRoleEnum.ADMIN:
			# 	raise exceptions.UserNotAuthorizedError
			
			# Delete participation
			await self.uow.participations.delete(participation_id)
