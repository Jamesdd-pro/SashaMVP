import abc

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from sqlalchemy.orm import selectinload

from serving.tenant.adapters import orm
from serving.tenant.adapters.orm import Tenant, Participation
from serving.tenant.dto.schemas import TenantDTO, ParticipationDTO, TenantRoleEnum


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
