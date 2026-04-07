from pydantic import BaseModel, ConfigDict, Field
from typing import Any
from datetime import datetime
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


class TenantFeatureDTO(BaseModel):
	id: int | None = None
	tenant_id: int
	feature_name: str
	is_enabled: bool = False

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class TenantAIContextDTO(BaseModel):
	"""
	Персональный AI контекст для tenant'а.
	Хранит накопленные знания и настройки для Gemini.
	"""
	id: int | None = None
	tenant_id: int
	
	# Персональные инструкции для AI
	custom_instructions: str | None = None
	
	# Правила маппинга категорий: {"description_pattern": category_id}
	category_rules: dict[str, Any] | None = Field(default_factory=dict)
	
	# Известные поставщики с настройками
	known_vendors: dict[str, Any] | None = Field(default_factory=dict)
	
	# Выученные паттерны из правок
	learned_patterns: dict[str, Any] | None = Field(default_factory=dict)
	
	# Примеры для few-shot learning
	few_shot_examples: list[dict[str, Any]] | None = Field(default_factory=list)
	
	# Gemini Cache (для оптимизации)
	gemini_cache_id: str | None = None
	gemini_cache_expires_at: datetime | None = None
	
	# Версия и статистика
	context_version: int = 1
	total_invoices_processed: int = 0
	total_corrections_learned: int = 0

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)


class TenantEmailMappingDTO(BaseModel):
	"""
	Маппинг email отправителя к tenant.
	Используется для автоматической привязки инвойсов из email.
	"""
	id: int | None = None
	tenant_id: int
	sender_email: str
	description: str | None = None
	is_active: bool = True
	created_at: datetime | None = None
	updated_at: datetime | None = None

	model_config = ConfigDict(from_attributes=True, use_enum_values=True)
