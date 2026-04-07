from pydantic import BaseModel, ConfigDict
import enum


class RoleEnum(str, enum.Enum):
	ADMIN = "admin"
	USER = "user"
	UNDEFINED = "undefined"


class UserDTO(BaseModel):
	id: int | None = None
	full_name: str
	email: str
	hashed_password: str
	is_active: bool = True
	role: RoleEnum = RoleEnum.UNDEFINED

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)
