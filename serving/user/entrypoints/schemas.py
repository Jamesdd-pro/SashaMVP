from pydantic import BaseModel, ConfigDict
from serving.user.dto.schemas import RoleEnum
from serving.tenant.dto.schemas import TenantRoleEnum


class TokenResponse(BaseModel):
	access_token: str
	refresh_token: str
	token_type: str = "bearer"


class RefreshTokenRequest(BaseModel):
	refresh_token: str


class TokenData(BaseModel):
	id: int
	full_name: str
	role: RoleEnum
	is_active: bool
	email: str


class LoginRequest(BaseModel):
	email: str
	password: str


class ParticipationResponse(BaseModel):
	id: int
	tenant_id: int
	tenant_name: str
	role: TenantRoleEnum

	model_config = ConfigDict(from_attributes=True)


class UserResponse(BaseModel):
	id: int
	full_name: str
	email: str
	role: RoleEnum
	is_active: bool
	participations: list[ParticipationResponse] = []

	model_config = ConfigDict(from_attributes=True)


class UserSignUpRequest(BaseModel):
	full_name: str
	email: str
	password: str


class UserSignUpResponse(BaseModel):
	message: str
	status_code: int


class ChangePasswordRequest(BaseModel):
	current_password: str
	new_password: str


class ChangePasswordResponse(BaseModel):
	message: str
	status_code: int
