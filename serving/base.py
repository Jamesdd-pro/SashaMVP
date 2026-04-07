from typing import Annotated

from sqlalchemy.ext.asyncio import AsyncAttrs
from sqlalchemy.orm import DeclarativeBase, mapped_column

uniq_str_an = Annotated[str, mapped_column(unique=True)]


class Base(AsyncAttrs, DeclarativeBase):
	__abstract__ = True
