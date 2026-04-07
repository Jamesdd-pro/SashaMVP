import abc

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from sqlalchemy.orm import selectinload

from serving.tenant.adapters import orm
from serving.tenant.adapters.orm import Tenant, Participation, TenantFeature, TenantAIContext, TenantEmailMapping
from serving.tenant.dto.schemas import TenantDTO, ParticipationDTO, TenantRoleEnum, TenantFeatureDTO, TenantAIContextDTO, TenantEmailMappingDTO


class TenantAbstractRepository(abc.ABC):
	async def add(self, tenant: TenantDTO) -> None:
		await self._add(tenant)

	async def get(self, tenant_id: int) -> TenantDTO | None:
		return await self._get(tenant_id)

	async def get_by_name(self, name: str) -> TenantDTO | None:
		return await self._get_by_name(name)

	async def delete(self, tenant_id: int) -> None:
		await self._delete(tenant_id)

	async def update(self) -> None:
		await self._update()

	@abc.abstractmethod
	async def _add(self, tenant: TenantDTO) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, tenant_id: int) -> TenantDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_name(self, name: str) -> TenantDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, tenant_id: int) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self) -> None:
		raise NotImplementedError


class TenantSqlAlchemyRepository(TenantAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, tenant: TenantDTO) -> None:
		self.session.add(Tenant(**tenant.model_dump()))

	async def _get(self, tenant_id: int) -> TenantDTO | None:
		query = select(Tenant).where(Tenant.id == tenant_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return TenantDTO.model_validate(obj)

	async def _get_by_name(self, name: str) -> TenantDTO | None:
		query = select(Tenant).where(Tenant.name == name)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return TenantDTO.model_validate(obj)

	async def _delete(self, tenant_id: int) -> None:
		query = delete(orm.tenant).where(orm.tenant.c.id == tenant_id)
		await self.session.execute(query)

	async def _update(self) -> None:
		await self.session.commit()


class ParticipationAbstractRepository(abc.ABC):
	async def add(self, participation: ParticipationDTO) -> None:
		await self._add(participation)

	async def get_by_user_id(self, user_id: int) -> list[ParticipationDTO]:
		return await self._get_by_user_id(user_id)

	async def get_by_user_id_with_tenant(self, user_id: int) -> list[Participation]:
		return await self._get_by_user_id_with_tenant(user_id)

	async def get_by_tenant_id_with_user(self, tenant_id: int) -> list[Participation]:
		return await self._get_by_tenant_id_with_user(tenant_id)

	async def get_by_id(self, participation_id: int) -> Participation | None:
		return await self._get_by_id(participation_id)

	async def update_role(self, participation_id: int, role: TenantRoleEnum) -> None:
		await self._update_role(participation_id, role)

	async def delete(self, participation_id: int) -> None:
		await self._delete(participation_id)

	@abc.abstractmethod
	async def _add(self, participation: ParticipationDTO) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_user_id(self, user_id: int) -> list[ParticipationDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_user_id_with_tenant(self, user_id: int) -> list[Participation]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_tenant_id_with_user(self, tenant_id: int) -> list[Participation]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_id(self, participation_id: int) -> Participation | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update_role(self, participation_id: int, role: TenantRoleEnum) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, participation_id: int) -> None:
		raise NotImplementedError


class ParticipationSqlAlchemyRepository(ParticipationAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, participation: ParticipationDTO) -> None:
		self.session.add(Participation(**participation.model_dump()))

	async def _get_by_user_id(self, user_id: int) -> list[ParticipationDTO]:
		query = select(Participation).where(Participation.user_id == user_id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ParticipationDTO.model_validate(obj) for obj in objs]

	async def _get_by_user_id_with_tenant(self, user_id: int) -> list[Participation]:
		query = select(Participation).options(selectinload(Participation.tenant)).where(Participation.user_id == user_id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return list(objs)

	async def _get_by_tenant_id_with_user(self, tenant_id: int) -> list[Participation]:
		query = select(Participation).options(selectinload(Participation.user)).where(Participation.tenant_id == tenant_id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return list(objs)

	async def _get_by_id(self, participation_id: int) -> Participation | None:
		query = select(Participation).options(selectinload(Participation.user)).where(Participation.id == participation_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		return obj if obj else None

	async def _update_role(self, participation_id: int, role: TenantRoleEnum) -> None:
		stmt = update(Participation).where(Participation.id == participation_id).values(role=role)
		await self.session.execute(stmt)
		await self.session.commit()

	async def _delete(self, participation_id: int) -> None:
		stmt = delete(Participation).where(Participation.id == participation_id)
		await self.session.execute(stmt)
		await self.session.commit()


class TenantFeatureAbstractRepository(abc.ABC):
	async def get_by_tenant_id(self, tenant_id: int) -> list[TenantFeatureDTO]:
		return await self._get_by_tenant_id(tenant_id)

	async def get_enabled_features(self, tenant_id: int) -> list[str]:
		return await self._get_enabled_features(tenant_id)

	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> list[TenantFeatureDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_enabled_features(self, tenant_id: int) -> list[str]:
		raise NotImplementedError


class TenantFeatureSqlAlchemyRepository(TenantFeatureAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _get_by_tenant_id(self, tenant_id: int) -> list[TenantFeatureDTO]:
		query = select(TenantFeature).where(TenantFeature.tenant_id == tenant_id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [TenantFeatureDTO.model_validate(obj) for obj in objs]

	async def _get_enabled_features(self, tenant_id: int) -> list[str]:
		query = select(TenantFeature.feature_name).where(
			TenantFeature.tenant_id == tenant_id,
			TenantFeature.is_enabled == True
		)
		result = await self.session.execute(query)
		return [row[0] for row in result.all()]


class TenantAIContextAbstractRepository(abc.ABC):
	"""Репозиторий для персонального AI контекста tenant'а"""
	
	async def get_by_tenant_id(self, tenant_id: int) -> TenantAIContextDTO | None:
		return await self._get_by_tenant_id(tenant_id)
	
	async def create_or_update(self, context: TenantAIContextDTO) -> TenantAIContextDTO:
		return await self._create_or_update(context)
	
	async def update_cache_info(self, tenant_id: int, cache_id: str, expires_at) -> None:
		await self._update_cache_info(tenant_id, cache_id, expires_at)
	
	async def increment_stats(self, tenant_id: int, invoices: int = 0, corrections: int = 0) -> None:
		await self._increment_stats(tenant_id, invoices, corrections)
	
	async def add_learned_pattern(self, tenant_id: int, pattern_key: str, pattern_value: dict) -> None:
		await self._add_learned_pattern(tenant_id, pattern_key, pattern_value)
	
	async def add_few_shot_example(self, tenant_id: int, example: dict) -> None:
		await self._add_few_shot_example(tenant_id, example)
	
	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> TenantAIContextDTO | None:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _create_or_update(self, context: TenantAIContextDTO) -> TenantAIContextDTO:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _update_cache_info(self, tenant_id: int, cache_id: str, expires_at) -> None:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _increment_stats(self, tenant_id: int, invoices: int, corrections: int) -> None:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _add_learned_pattern(self, tenant_id: int, pattern_key: str, pattern_value: dict) -> None:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _add_few_shot_example(self, tenant_id: int, example: dict) -> None:
		raise NotImplementedError


class TenantAIContextSqlAlchemyRepository(TenantAIContextAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session
	
	async def _get_by_tenant_id(self, tenant_id: int) -> TenantAIContextDTO | None:
		query = select(TenantAIContext).where(TenantAIContext.tenant_id == tenant_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return TenantAIContextDTO.model_validate(obj)
	
	async def _create_or_update(self, context: TenantAIContextDTO) -> TenantAIContextDTO:
		# Проверяем существует ли уже контекст
		query = select(TenantAIContext).where(TenantAIContext.tenant_id == context.tenant_id)
		result = await self.session.execute(query)
		existing = result.scalars().first()
		
		if existing:
			# Обновляем существующий
			existing.custom_instructions = context.custom_instructions
			existing.category_rules = context.category_rules
			existing.known_vendors = context.known_vendors
			existing.learned_patterns = context.learned_patterns
			existing.few_shot_examples = context.few_shot_examples
			existing.context_version = (existing.context_version or 0) + 1
			await self.session.flush()
			await self.session.refresh(existing)
			return TenantAIContextDTO.model_validate(existing)
		else:
			# Создаём новый
			new_context = TenantAIContext(
				tenant_id=context.tenant_id,
				custom_instructions=context.custom_instructions,
				category_rules=context.category_rules or {},
				known_vendors=context.known_vendors or {},
				learned_patterns=context.learned_patterns or {},
				few_shot_examples=context.few_shot_examples or [],
				context_version=1,
			)
			self.session.add(new_context)
			await self.session.flush()
			await self.session.refresh(new_context)
			return TenantAIContextDTO.model_validate(new_context)
	
	async def _update_cache_info(self, tenant_id: int, cache_id: str, expires_at) -> None:
		stmt = update(TenantAIContext).where(
			TenantAIContext.tenant_id == tenant_id
		).values(
			gemini_cache_id=cache_id,
			gemini_cache_expires_at=expires_at,
		)
		await self.session.execute(stmt)
	
	async def _increment_stats(self, tenant_id: int, invoices: int = 0, corrections: int = 0) -> None:
		query = select(TenantAIContext).where(TenantAIContext.tenant_id == tenant_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		
		if obj:
			if invoices > 0:
				obj.total_invoices_processed = (obj.total_invoices_processed or 0) + invoices
			if corrections > 0:
				obj.total_corrections_learned = (obj.total_corrections_learned or 0) + corrections
	
	async def _add_learned_pattern(self, tenant_id: int, pattern_key: str, pattern_value: dict) -> None:
		query = select(TenantAIContext).where(TenantAIContext.tenant_id == tenant_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		
		if obj:
			patterns = obj.learned_patterns or {}
			patterns[pattern_key] = pattern_value
			obj.learned_patterns = patterns
			obj.context_version = (obj.context_version or 0) + 1
	
	async def _add_few_shot_example(self, tenant_id: int, example: dict) -> None:
		query = select(TenantAIContext).where(TenantAIContext.tenant_id == tenant_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		
		if obj:
			examples = obj.few_shot_examples or []
			# Ограничиваем количество примеров (храним последние 100)
			examples.append(example)
			if len(examples) > 100:
				examples = examples[-100:]
			obj.few_shot_examples = examples
			obj.context_version = (obj.context_version or 0) + 1


class TenantEmailMappingAbstractRepository(abc.ABC):
	"""Репозиторий для маппинга email отправителей к tenant'ам"""
	
	async def add(self, mapping: TenantEmailMappingDTO) -> TenantEmailMappingDTO:
		return await self._add(mapping)
	
	async def get_by_tenant_id(self, tenant_id: int) -> list[TenantEmailMappingDTO]:
		return await self._get_by_tenant_id(tenant_id)
	
	async def get_by_sender_email(self, sender_email: str) -> TenantEmailMappingDTO | None:
		return await self._get_by_sender_email(sender_email)
	
	async def delete(self, mapping_id: int) -> None:
		await self._delete(mapping_id)
	
	async def get_by_id(self, mapping_id: int) -> TenantEmailMappingDTO | None:
		return await self._get_by_id(mapping_id)
	
	@abc.abstractmethod
	async def _add(self, mapping: TenantEmailMappingDTO) -> TenantEmailMappingDTO:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> list[TenantEmailMappingDTO]:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _get_by_sender_email(self, sender_email: str) -> TenantEmailMappingDTO | None:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _delete(self, mapping_id: int) -> None:
		raise NotImplementedError
	
	@abc.abstractmethod
	async def _get_by_id(self, mapping_id: int) -> TenantEmailMappingDTO | None:
		raise NotImplementedError


class TenantEmailMappingSqlAlchemyRepository(TenantEmailMappingAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session
	
	async def _add(self, mapping: TenantEmailMappingDTO) -> TenantEmailMappingDTO:
		# Normalize email to lowercase
		db_mapping = TenantEmailMapping(
			tenant_id=mapping.tenant_id,
			sender_email=mapping.sender_email.lower().strip(),
			description=mapping.description,
			is_active=mapping.is_active,
		)
		self.session.add(db_mapping)
		await self.session.flush()
		await self.session.refresh(db_mapping)
		return TenantEmailMappingDTO.model_validate(db_mapping)
	
	async def _get_by_tenant_id(self, tenant_id: int) -> list[TenantEmailMappingDTO]:
		query = select(TenantEmailMapping).where(
			TenantEmailMapping.tenant_id == tenant_id
		).order_by(TenantEmailMapping.sender_email)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [TenantEmailMappingDTO.model_validate(obj) for obj in objs]
	
	async def _get_by_sender_email(self, sender_email: str) -> TenantEmailMappingDTO | None:
		# Normalize email to lowercase for lookup
		query = select(TenantEmailMapping).where(
			TenantEmailMapping.sender_email == sender_email.lower().strip(),
			TenantEmailMapping.is_active == True
		)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return TenantEmailMappingDTO.model_validate(obj)
	
	async def _delete(self, mapping_id: int) -> None:
		stmt = delete(TenantEmailMapping).where(TenantEmailMapping.id == mapping_id)
		await self.session.execute(stmt)
	
	async def _get_by_id(self, mapping_id: int) -> TenantEmailMappingDTO | None:
		query = select(TenantEmailMapping).where(TenantEmailMapping.id == mapping_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return TenantEmailMappingDTO.model_validate(obj)
