from sqlalchemy import (
	JSON,
	Boolean,
	ForeignKey,
	Integer,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from data_sources.adapters.base_orm import Base


class DataSourceConfig(Base):
	__tablename__ = "data_source_configs"
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	name: Mapped[str]
	host: Mapped[str]
	port: Mapped[int | None]
	auth_type: Mapped[str]
	endpoints: Mapped[dict] = mapped_column(JSON, nullable=False)
	data_sources: Mapped[list["DataSource"]] = relationship(
		"DataSource", back_populates="data_source_config"
	)


class DataSource(Base):
	__tablename__ = "data_sources"
	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	tenant_id: Mapped[int] = mapped_column(Integer, nullable=False)
	destination_tenant_id: Mapped[int]
	data_source_config_id: Mapped[int] = mapped_column(
		Integer, ForeignKey("data_source_configs.id"), nullable=False
	)
	credentials: Mapped[dict] = mapped_column(JSON, nullable=False)
	is_active: Mapped[bool] = mapped_column(Boolean, default=True)
	timeout: Mapped[int] = mapped_column(Integer, default=10)
	retry_attempts: Mapped[int] = mapped_column(Integer, default=3)
	retry_delay: Mapped[int] = mapped_column(Integer, default=1)
	data_source_config: Mapped["DataSourceConfig"] = relationship(
		"DataSourceConfig", back_populates="data_sources", lazy="joined"
	)
