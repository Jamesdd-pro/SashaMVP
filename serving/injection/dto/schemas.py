from pydantic import BaseModel, ConfigDict
import enum


class TenantRoleEnum(str, enum.Enum):
	ADMIN = "Admin"
	FINANCE_MANAGER = "Finance Manager"
	ACCOUNTANT = "Accountant"
	VIEWER = "Viewer"


class TenantDTO(BaseModel):
	id: int | None = None
	name: str
	is_active: bool = True

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class ParticipationDTO(BaseModel):
	id: int | None = None
	tenant_id: int
	user_id: int
	role: TenantRoleEnum = TenantRoleEnum.VIEWER

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)
