from datetime import timedelta
from typing import Annotated

import jwt
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer

from serving import utils
from serving.config import settings
from serving.user.dto.schemas import UserDTO, RoleEnum
from serving.user.entrypoints import schemas
from serving.user.service_layer import exceptions
from serving.user.service_layer.uow import SqlAlchemyUoW
from serving.tenant.service_layer.uow import SqlAlchemyUoW as TenantSqlAlchemyUoW
from serving.tenant.dto.schemas import ParticipationDTO, TenantRoleEnum
from serving.logging_setup import get_logger

logger = get_logger()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


class UserManager:
	def __init__(self) -> None:
		super().__init__()
		self.uow = SqlAlchemyUoW()

	async def login(self, email: str, password: str) -> tuple[str, str]:
		async with self.uow:
			# username from OAuth2PasswordRequestForm is actually email
			user_db = await self.uow.users.get(email)
			if not user_db:
				raise exceptions.UserNotFoundError
			if not utils.verify_password(password, user_db.hashed_password):
				raise exceptions.UserInvalidCredentialsError
			data_for_token = {
				"id": user_db.id,
				"full_name": user_db.full_name,
				"email": user_db.email,
				"role": user_db.role,
				"is_active": user_db.is_active,
			}
		access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
		access_token = utils.create_access_token(
			data=data_for_token,
			expires_delta=access_token_expires,
		)
		refresh_token_expires = timedelta(days=settings.refresh_token_epxire_days)
		refresh_token = utils.create_refresh_token(
			data=data_for_token,
			expires_delta=refresh_token_expires,
		)
		return access_token, refresh_token

	async def refresh_token(self, refresh_token: str) -> tuple[str, str]:
		try:
			payload: dict = jwt.decode(refresh_token, settings.secret_key, algorithms=[settings.algorithm])
			
			# Validate token type
			if payload.get("type") != "refresh":
				logger.warning("Token is not a refresh token")
				raise exceptions.UserInvalidCredentialsError
			
			email = payload.get("email")
			id = payload.get("id")
			
			if not email or not id:
				logger.warning(f"Refresh token missing required fields: email={email}, id={id}")
				raise exceptions.UserInvalidCredentialsError
			
			# Verify user still exists and is active
			async with self.uow:
				user_db = await self.uow.users.get(email)
				if not user_db:
					logger.warning(f"User not found for email: {email}")
					raise exceptions.UserNotFoundError
				if not user_db.is_active:
					logger.warning(f"User is not active: {email}")
					raise exceptions.UserInvalidCredentialsError
				
				data_for_token = {
					"id": user_db.id,
					"full_name": user_db.full_name,
					"email": user_db.email,
					"role": user_db.role,
					"is_active": user_db.is_active,
				}
			
			# Create new tokens
			access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
			access_token = utils.create_access_token(
				data=data_for_token,
				expires_delta=access_token_expires,
			)
			refresh_token_expires = timedelta(days=settings.refresh_token_epxire_days)
			new_refresh_token = utils.create_refresh_token(
				data=data_for_token,
				expires_delta=refresh_token_expires,
			)
			
			return access_token, new_refresh_token
		except jwt.ExpiredSignatureError:
			logger.warning("Refresh token expired")
			raise exceptions.UserInvalidCredentialsError
		except jwt.InvalidTokenError as e:
			logger.warning(f"Invalid refresh token: {e}")
			raise exceptions.UserInvalidCredentialsError
		except (exceptions.UserNotFoundError, exceptions.UserInvalidCredentialsError):
			raise
		except Exception as e:
			logger.error(f"Unexpected error in refresh_token: {e}", exc_info=True)
			raise exceptions.UserInvalidCredentialsError

	@staticmethod
	async def get_current_user(
		token: Annotated[str, Depends(oauth2_scheme)],
	) -> schemas.UserResponse:
		try:
			payload: dict = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
			id = payload.get("id")
			email = payload.get("email")
			role = payload.get("role")
			is_active = payload.get("is_active")
			full_name = payload.get("full_name")
			
			# Validate required fields
			if not email or not id:
				logger.warning(f"Token missing required fields: email={email}, id={id}")
				raise exceptions.UserInvalidCredentialsError
			
			# Use email from token to find user
			async with SqlAlchemyUoW() as uow:
				user = await uow.users.get(email)
				if not user:
					logger.warning(f"User not found for email: {email}")
					raise exceptions.UserNotFoundError
				
				# Get user participations with tenant information
				participations = []
				if user.id:
					async with TenantSqlAlchemyUoW() as tenant_uow:
						participation_objs = await tenant_uow.participations.get_by_user_id_with_tenant(user.id)
						logger.info(f"Found {len(participation_objs)} participations for user {user.id}")
						for p in participation_objs:
							logger.info(f"Participation: id={p.id}, tenant_id={p.tenant_id}, tenant_name={p.tenant.name if p.tenant else 'None'}, role={p.role}")
						participations = [
							schemas.ParticipationResponse(
								id=p.id if p.id is not None else 0,
								tenant_id=p.tenant_id,
								tenant_name=p.tenant.name if p.tenant else "",
								role=p.role,
							)
							for p in participation_objs
							if p.id is not None
						]
						logger.info(f"Created {len(participations)} participation responses for user {user.id}: {[(p.tenant_id, p.tenant_name) for p in participations]}")
				
				# Convert UserDTO to UserResponse
				return schemas.UserResponse(
					id=user.id,
					email=user.email,
					full_name=user.full_name,
					role=user.role,
					is_active=user.is_active,
					participations=participations,
				)
		except jwt.ExpiredSignatureError:
			logger.warning("Token expired")
			raise exceptions.UserInvalidCredentialsError
		except jwt.InvalidTokenError as e:
			logger.warning(f"Invalid token: {e}")
			raise exceptions.UserInvalidCredentialsError
		except (exceptions.UserNotFoundError, exceptions.UserInvalidCredentialsError):
			# Re-raise our custom exceptions
			raise
		except Exception as e:
			logger.error(f"Unexpected error in get_current_user: {e}", exc_info=True)
			raise exceptions.UserInvalidCredentialsError

	async def registration(self, user_data: schemas.UserSignUpRequest) -> None:
		user_id: int | None = None
		async with self.uow:
			logger.info(f"Checking if user already exists for email: {user_data.email}")
			user = await self.uow.users.get(user_data.email)
			if user:
				raise exceptions.UserAlreadyExistsError

			logger.info(f"Creating new user: {user_data.email}")
			user = UserDTO(
				full_name=user_data.full_name,
				email=user_data.email,
				hashed_password=utils.get_password_hash(user_data.password),
				is_active=True,
				role=RoleEnum.ADMIN,
			)
			await self.uow.users.add(user)
			await self.uow.commit()
			logger.info(f"User created and committed to database: {user_data.email}")
			
			# Reload user to get ID
			created_user = await self.uow.users.get(user_data.email)
			if not created_user or not created_user.id:
				logger.error(f"Failed to reload created user: {user_data.email}")
				return
			user_id = created_user.id
			logger.info(f"User ID obtained: {user_id} for email: {user_data.email}")
		
		# Add user to Demo Hotel automatically (outside of user UoW transaction)
		if user_id:
			logger.info(f"Starting process to add user {user_id} ({user_data.email}) to Demo Hotel")
			try:
				await self._add_user_to_demo_hotel(user_id)
				logger.info(f"Completed process to add user {user_id} to Demo Hotel")
			except Exception as e:
				# Log but don't fail registration - this is important for debugging
				logger.error(f"CRITICAL: Failed to add user {user_id} to Demo Hotel during registration: {e}", exc_info=True)
				# Re-raise to see the error in logs, but registration should still succeed
				# Actually, let's not re-raise - we want registration to succeed even if Demo Hotel addition fails
				pass
	
	async def _add_user_to_demo_hotel(self, user_id: int) -> None:
		"""Add user to Demo Hotel with VIEWER role"""
		logger.info(f"_add_user_to_demo_hotel called for user_id: {user_id}")
		try:
			async with TenantSqlAlchemyUoW() as tenant_uow:
				logger.info(f"Tenant UoW context entered for user {user_id}")
				
				# Find Demo Hotel
				logger.info(f"Searching for Demo Hotel...")
				demo_hotel = await tenant_uow.tenants.get_by_name("Demo Hotel")
				if not demo_hotel or not demo_hotel.id:
					logger.warning(f"Demo Hotel not found, skipping auto-add to Demo Hotel for user {user_id}")
					logger.warning("Please ensure migration n4o5p6q7r8s9_add_tenant_features has been run")
					raise Exception(f"Demo Hotel not found in database")
				
				logger.info(f"Found Demo Hotel with ID {demo_hotel.id}, name: {demo_hotel.name}")
				
				# Check if participation already exists
				logger.info(f"Checking for existing participations for user {user_id} in Demo Hotel {demo_hotel.id}")
				existing_participations = await tenant_uow.participations.get_by_tenant_id_with_user(demo_hotel.id)
				logger.info(f"Found {len(existing_participations)} existing participations in Demo Hotel")
				
				for p in existing_participations:
					if p.user_id == user_id:
						# Participation already exists
						logger.info(f"User {user_id} already has access to Demo Hotel (participation_id={p.id})")
						return
				
				# Create participation
				logger.info(f"Creating new participation for user {user_id} in Demo Hotel {demo_hotel.id}")
				participation = ParticipationDTO(
					tenant_id=demo_hotel.id,
					user_id=user_id,
					role=TenantRoleEnum.VIEWER,
				)
				await tenant_uow.participations.add(participation)
				logger.info(f"Participation added to session, committing...")
				await tenant_uow.commit()
				logger.info(f"Successfully added user {user_id} to Demo Hotel with VIEWER role (tenant_id={demo_hotel.id})")
		except Exception as e:
			# Don't fail user registration if Demo Hotel addition fails, but log the error
			logger.error(f"ERROR: Failed to add user {user_id} to Demo Hotel: {e}", exc_info=True)
			# Re-raise to see what went wrong
			raise
	
	async def change_password(self, user_id: int, current_password: str, new_password: str) -> None:
		"""Change user password"""
		async with self.uow:
			# Get user by ID
			user = await self.uow.users.get_by_id(user_id)
			if not user:
				raise exceptions.UserNotFoundError
			
			# Verify current password
			if not utils.verify_password(current_password, user.hashed_password):
				raise exceptions.UserInvalidCredentialsError
			
			# Update password
			from serving.user.adapters.orm import User as UserORM
			from sqlalchemy import select
			
			query = select(UserORM).where(UserORM.id == user_id)
			result = await self.uow.session.execute(query)
			user_orm = result.scalars().first()
			
			if not user_orm:
				raise exceptions.UserNotFoundError
			
			# Update hashed password
			user_orm.hashed_password = utils.get_password_hash(new_password)
			await self.uow.commit()
			logger.info(f"Password changed for user {user_id}")