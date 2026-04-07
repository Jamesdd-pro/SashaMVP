from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from serving.base import uniq_str_an
from serving.tenant.dto.schemas import TenantRoleEnum
from serving.tenant.adapters.base_orm import Base

if TYPE_CHECKING:
	from serving.user.adapters.orm import User


class DataSourceConfiguration(Base):
	__tablename__ = "data_source_configurations"
	
	name: Mapped[uniq_str_an]
	description: Mapped[str]
