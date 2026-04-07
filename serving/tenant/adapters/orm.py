from typing import TYPE_CHECKING
from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String, Text, JSON, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship

from serving.base import uniq_str_an
from serving.tenant.dto.schemas import TenantRoleEnum
from serving.tenant.adapters.base_orm import Base

if TYPE_CHECKING:
	from serving.user.adapters.orm import User

class Tenant(Base):
	__tablename__ = "tenants"
	
	name: Mapped[uniq_str_an]
	is_active: Mapped[bool] = mapped_column(Boolean, default=True)
	
	participants: Mapped[list["Participation"]] = relationship(
		'Participation',
		back_populates='tenant',
	)
	features: Mapped[list["TenantFeature"]] = relationship(
		'TenantFeature',
		back_populates='tenant',
		cascade='all, delete-orphan',
	)


class Participation(Base):
	__tablename__ = "participations"
	
	tenant_id: Mapped[int] = mapped_column(ForeignKey('tenants.id'))
	user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
	role: Mapped[TenantRoleEnum] = mapped_column(
		default=TenantRoleEnum.VIEWER,
		server_default=TenantRoleEnum.VIEWER.name,
	)
	tenant: Mapped["Tenant"] = relationship(
		'Tenant',
		back_populates='participants',
	)
	user: Mapped["User"] = relationship(
		'User',
		back_populates='participations',
	)


class TenantFeature(Base):
	__tablename__ = "tenant_features"
	
	tenant_id: Mapped[int] = mapped_column(ForeignKey('tenants.id', ondelete='CASCADE'))
	feature_name: Mapped[str] = mapped_column(String(100), nullable=False)
	is_enabled: Mapped[bool] = mapped_column(Boolean, default=False, server_default='false')
	
	tenant: Mapped["Tenant"] = relationship(
		'Tenant',
		back_populates='features',
	)


class TenantEmailMapping(Base):
	"""
	Маппинг email отправителя к tenant.
	Используется для автоматической привязки инвойсов из email к нужному tenant.
	"""
	__tablename__ = "tenant_email_mappings"
	
	tenant_id: Mapped[int] = mapped_column(ForeignKey('tenants.id', ondelete='CASCADE'))
	sender_email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
	description: Mapped[str | None] = mapped_column(String(255), nullable=True)
	is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default='true')
	
	tenant: Mapped["Tenant"] = relationship('Tenant')


class TenantAIContext(Base):
	"""
	Персональный AI контекст для каждого tenant'а (отеля).
	Хранит накопленные знания, правила и настройки для Gemini.
	Данные персистентны и не потеряются даже через годы.
	"""
	__tablename__ = "tenant_ai_contexts"
	
	tenant_id: Mapped[int] = mapped_column(
		ForeignKey('tenants.id', ondelete='CASCADE'), 
		unique=True, 
		nullable=False
	)
	
	# Персональные инструкции для AI (добавляются в промпт)
	custom_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
	
	# Правила маппинга категорий: {"coffee beans": 1234, "cleaning": 5678}
	category_rules: Mapped[dict | None] = mapped_column(JSON, nullable=True)
	
	# Известные поставщики: {"Artur&Guerreiro": {"default_category": 1234, "notes": "..."}}
	known_vendors: Mapped[dict | None] = mapped_column(JSON, nullable=True)
	
	# Выученные паттерны из истории правок (автоматически накапливаются)
	learned_patterns: Mapped[dict | None] = mapped_column(JSON, nullable=True)
	
	# Примеры успешных классификаций для few-shot learning
	few_shot_examples: Mapped[list | None] = mapped_column(JSON, nullable=True)
	
	# Gemini Cache ID (для оптимизации, пересоздаётся если истёк)
	gemini_cache_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
	gemini_cache_expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
	
	# Версия контекста (инкрементируется при изменениях, для инвалидации кэша)
	context_version: Mapped[int] = mapped_column(default=1, server_default='1')
	
	# Статистика
	total_invoices_processed: Mapped[int] = mapped_column(default=0, server_default='0')
	total_corrections_learned: Mapped[int] = mapped_column(default=0, server_default='0')
	
	tenant: Mapped["Tenant"] = relationship('Tenant')
