from pydantic import BaseModel, ConfigDict
from serving.user.dto.schemas import RoleEnum
from serving.tenant.dto.schemas import TenantRoleEnum


class CreateTenantRequest(BaseModel):
	name: str


class TenantResponse(BaseModel):
	id: int
	name: str
	is_active: bool


class ParticipantUserResponse(BaseModel):
	id: int
	full_name: str
	email: str
	role: RoleEnum
	is_active: bool


class ParticipantResponse(BaseModel):
	id: int
	tenant_id: int
	user_id: int
	role: TenantRoleEnum
	user: ParticipantUserResponse

	model_config = ConfigDict(from_attributes=True)


class InviteUserRequest(BaseModel):
	full_name: str
	email: str
	password: str
	role: TenantRoleEnum


class InviteUserResponse(BaseModel):
	message: str
	status_code: int
	participant: ParticipantResponse


class UpdateParticipantRoleRequest(BaseModel):
	role: TenantRoleEnum


class UpdateParticipantRoleResponse(BaseModel):
	message: str
	status_code: int
	participant: ParticipantResponse
