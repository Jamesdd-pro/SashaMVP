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


# Email Mapping schemas
class EmailMappingResponse(BaseModel):
	id: int
	tenant_id: int
	sender_email: str
	description: str | None = None
	is_active: bool = True
	created_at: str | None = None
	updated_at: str | None = None

	model_config = ConfigDict(from_attributes=True)


class CreateEmailMappingRequest(BaseModel):
	sender_email: str
	description: str | None = None


class CreateEmailMappingResponse(BaseModel):
	message: str
	status_code: int
	mapping: EmailMappingResponse
