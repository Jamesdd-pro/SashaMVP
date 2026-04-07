import abc

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from serving.user.adapters import orm
from serving.user.adapters.orm import User
from serving.user.dto.schemas import UserDTO


class UserAbstractRepository(abc.ABC):
	async def add(self, user: UserDTO) -> None:
		await self._add(user)

	async def get(self, email: str) -> UserDTO | None:
		return await self._get(email)

	async def get_by_id(self, user_id: int) -> UserDTO | None:
		return await self._get_by_id(user_id)

	async def delete(self, email: str) -> None:
		await self._delete(email)

	async def update(self) -> None:
		await self._update()

	@abc.abstractmethod
	async def _add(self, user: UserDTO) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, email: str) -> UserDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_id(self, user_id: int) -> UserDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, email: str) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self) -> None:
		raise NotImplementedError


class UserSqlAlchemyRepository(UserAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, user: UserDTO) -> None:
		self.session.add(User(**user.model_dump()))

	async def _get(self, email: str) -> UserDTO | None:
		query = select(User).where(User.email == email)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return UserDTO.model_validate(obj)

	async def _get_by_id(self, user_id: int) -> UserDTO | None:
		query = select(User).where(User.id == user_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return UserDTO.model_validate(obj)

	async def _delete(self, email: str) -> None:
		query = delete(orm.user).where(orm.user.c.email == email)
		await self.session.execute(query)

	async def _update(self) -> None:
		await self.session.commit()
