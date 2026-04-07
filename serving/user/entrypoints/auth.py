from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm

from serving.context import get_context
from serving.user.entrypoints import schemas
from serving.user.service_layer.manager import UserManager
from serving.logging_setup import get_logger

logger = get_logger()

router = APIRouter(prefix="/auth")


@router.post("/login")
async def login(
	form_data: Annotated[OAuth2PasswordRequestForm, Depends()],  # username is actually email
	user_manager: UserManager = Depends(UserManager),
) -> schemas.TokenResponse:
	ctx = get_context()
	logger.info(f"Context in login: {ctx}")
	access_token, refresh_token = await user_manager.login(
		form_data.username,
		form_data.password,
	)
	return schemas.TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/signup")
async def signup(
	user_data: schemas.UserSignUpRequest,
	user_manager: UserManager = Depends(UserManager),
) -> schemas.UserSignUpResponse:
	ctx = get_context()
	logger.info(f"Context in signup: {ctx}")
	logger.info(f"Processing registration request for email: {user_data.email}")
	try:
		await user_manager.registration(user_data)
		logger.info(f"User registration completed successfully for email: {user_data.email}")
	except Exception as e:
		logger.error(f"Error during user registration: {e}", exc_info=True)
		raise
	return schemas.UserSignUpResponse(
		message="User created successfully",
		status_code=201,
	)


@router.post("/refresh")
async def refresh(
	refresh_request: schemas.RefreshTokenRequest,
	user_manager: UserManager = Depends(UserManager),
) -> schemas.TokenResponse:
	ctx = get_context()
	logger.info(f"Context in refresh: {ctx}")
	access_token, refresh_token = await user_manager.refresh_token(refresh_request.refresh_token)
	return schemas.TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.get("/me")
async def get_current_user(
	current_user: Annotated[schemas.UserResponse, Depends(UserManager.get_current_user)],
) -> schemas.UserResponse:
	ctx = get_context()
	ctx.tenant_id = 123
	logger.info(f"Context in get_current_user: {ctx}")
	return current_user


@router.post("/change-password")
async def change_password(
	password_data: schemas.ChangePasswordRequest,
	current_user: Annotated[schemas.UserResponse, Depends(UserManager.get_current_user)],
	user_manager: UserManager = Depends(UserManager),
) -> schemas.ChangePasswordResponse:
	ctx = get_context()
	logger.info(f"Context in change_password: {ctx}")
	await user_manager.change_password(
		current_user.id,
		password_data.current_password,
		password_data.new_password,
	)
	return schemas.ChangePasswordResponse(
		message="Password changed successfully",
		status_code=200,
	)
