from typing import TYPE_CHECKING

from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from serving.base import uniq_str_an
from serving.user.adapters.base_orm import Base
from serving.user.dto.schemas import RoleEnum

if TYPE_CHECKING:
	from serving.tenant.adapters.orm import Participation


class User(Base):
	__tablename__ = "users"
	
	full_name: Mapped[str]
	email: Mapped[uniq_str_an]
	hashed_password: Mapped[str] = mapped_column(String, nullable=False)
	is_active: Mapped[bool] = mapped_column(Boolean, default=True)
	role: Mapped[RoleEnum] = mapped_column(
		default=RoleEnum.USER,
		server_default="'UNDEFINED'",
	)
	
	participations: Mapped[list["Participation"]] = relationship(
		'Participation',
		back_populates='user',
	)
