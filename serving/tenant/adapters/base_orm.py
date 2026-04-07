from datetime import datetime
from typing import Annotated

from sqlalchemy import func, Integer
from sqlalchemy.orm import Mapped, declared_attr, mapped_column
from serving.base import Base as BaseModel


class Base(BaseModel):
	__abstract__ = True
	
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	created_at: Mapped[datetime] = mapped_column(server_default=func.now())
	updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

	@declared_attr.directive
	def __tablename__(cls) -> str:
		return cls.__name__.lower() + "s"
