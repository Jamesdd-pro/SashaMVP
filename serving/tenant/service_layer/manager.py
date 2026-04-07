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
from serving.compute.service_layer.uow import SqlAlchemyUoW as ComputeSqlAlchemyUoW
from serving.compute.dto.schemas import USALIClassificationDTO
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
			
			# Copy categories from usali_categories to tenant_usali_categories for the new tenant
			async with ComputeSqlAlchemyUoW() as compute_uow:
				# Get all global categories
				global_categories = await compute_uow.usali_categories.get_all(tenant_id=None)
				
				# Copy each category to tenant_usali_categories
				for category in global_categories:
					await compute_uow.usali_categories.add(category, tenant_id=created_tenant.id)
				
				await compute_uow.commit()
				logger.info(f"Copied {len(global_categories)} categories to tenant {created_tenant.id}")
			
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
				
				# Add new user to Demo Hotel automatically
				await self._add_user_to_demo_hotel(user_id)
		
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
	
	async def add_current_user_to_demo_hotel(self, user_id: int) -> dict:
		"""Add current user to Demo Hotel with VIEWER role (public method)"""
		try:
			async with self.uow:
				# Find Demo Hotel
				demo_hotel = await self.uow.tenants.get_by_name("Demo Hotel")
				if not demo_hotel or not demo_hotel.id:
					from serving.tenant.service_layer import exceptions as tenant_exceptions
					raise tenant_exceptions.TenantNotFoundError("Demo Hotel not found. Please ensure migration has been run.")
				
				# Check if participation already exists
				existing_participations = await self.uow.participations.get_by_tenant_id_with_user(demo_hotel.id)
				for p in existing_participations:
					if p.user_id == user_id:
						# Participation already exists
						logger.info(f"User {user_id} already has access to Demo Hotel")
						return {
							"message": "User already has access to Demo Hotel",
							"tenant_id": demo_hotel.id,
							"tenant_name": demo_hotel.name,
						}
				
				# Create participation
				participation = ParticipationDTO(
					tenant_id=demo_hotel.id,
					user_id=user_id,
					role=TenantRoleEnum.VIEWER,
				)
				await self.uow.participations.add(participation)
				await self.uow.commit()
				logger.info(f"Added user {user_id} to Demo Hotel with VIEWER role")
				return {
					"message": "Successfully added to Demo Hotel",
					"tenant_id": demo_hotel.id,
					"tenant_name": demo_hotel.name,
				}
		except Exception as e:
			logger.error(f"Failed to add user {user_id} to Demo Hotel: {e}", exc_info=True)
			raise
	
	async def _add_user_to_demo_hotel(self, user_id: int) -> None:
		"""Add user to Demo Hotel with VIEWER role (private method for automatic addition)"""
		try:
			async with self.uow:
				# Find Demo Hotel
				demo_hotel = await self.uow.tenants.get_by_name("Demo Hotel")
				if not demo_hotel or not demo_hotel.id:
					logger.warning("Demo Hotel not found, skipping auto-add to Demo Hotel")
					return
				
				# Check if participation already exists
				existing_participations = await self.uow.participations.get_by_tenant_id_with_user(demo_hotel.id)
				for p in existing_participations:
					if p.user_id == user_id:
						# Participation already exists
						logger.info(f"User {user_id} already has access to Demo Hotel")
						return
				
				# Create participation
				participation = ParticipationDTO(
					tenant_id=demo_hotel.id,
					user_id=user_id,
					role=TenantRoleEnum.VIEWER,
				)
				await self.uow.participations.add(participation)
				await self.uow.commit()
				logger.info(f"Added user {user_id} to Demo Hotel with VIEWER role")
		except Exception as e:
			# Don't fail user invitation if Demo Hotel addition fails
			logger.error(f"Failed to add user {user_id} to Demo Hotel: {e}", exc_info=True)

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

	async def get_tenant_features(self, tenant_id: int) -> list[str]:
		"""Get enabled features for a tenant"""
		async with self.uow:
			features = await self.uow.tenant_features.get_enabled_features(tenant_id)
			return features

	# Email Mapping methods
	async def get_email_mappings(self, tenant_id: int) -> list:
		"""Get all email mappings for a tenant"""
		from serving.tenant.dto.schemas import TenantEmailMappingDTO
		async with self.uow:
			mappings = await self.uow.email_mappings.get_by_tenant_id(tenant_id)
			return mappings

	async def create_email_mapping(
		self,
		tenant_id: int,
		sender_email: str,
		description: str | None = None,
	):
		"""Create a new email mapping for a tenant"""
		from serving.tenant.dto.schemas import TenantEmailMappingDTO
		
		async with self.uow:
			# Check if email is already mapped (globally)
			existing = await self.uow.email_mappings.get_by_sender_email(sender_email)
			if existing:
				raise exceptions.EmailMappingAlreadyExistsError(
					f"Email {sender_email} is already mapped to a tenant"
				)
			
			mapping = TenantEmailMappingDTO(
				tenant_id=tenant_id,
				sender_email=sender_email.lower().strip(),
				description=description,
				is_active=True,
			)
			created_mapping = await self.uow.email_mappings.add(mapping)
			await self.uow.commit()
			logger.info(f"Created email mapping: {sender_email} -> tenant {tenant_id}")
			return created_mapping

	async def delete_email_mapping(self, tenant_id: int, mapping_id: int) -> None:
		"""Delete an email mapping"""
		async with self.uow:
			# Verify mapping belongs to tenant
			mapping = await self.uow.email_mappings.get_by_id(mapping_id)
			if not mapping:
				raise exceptions.EmailMappingNotFoundError
			if mapping.tenant_id != tenant_id:
				raise exceptions.UserNotAuthorizedError
			
			await self.uow.email_mappings.delete(mapping_id)
			await self.uow.commit()
			logger.info(f"Deleted email mapping {mapping_id}")

	async def get_tenant_by_sender_email(self, sender_email: str) -> int | None:
		"""Get tenant ID by sender email (for email worker)"""
		async with self.uow:
			mapping = await self.uow.email_mappings.get_by_sender_email(sender_email)
			if mapping:
				return mapping.tenant_id
			return None
