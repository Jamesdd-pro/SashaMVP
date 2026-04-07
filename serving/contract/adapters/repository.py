import abc

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from serving.contract.adapters.orm import Contract, ContractFile, ContractHistory, ContractInvoice
from serving.contract.dto.schemas import ContractDTO, ContractFileDTO, ContractHistoryDTO, ContractInvoiceDTO
from serving.logging_setup import get_logger

logger = get_logger()


class ContractAbstractRepository(abc.ABC):
	async def add(self, contract: ContractDTO) -> ContractDTO:
		return await self._add(contract)

	async def get(self, contract_id: int) -> ContractDTO | None:
		return await self._get(contract_id)

	async def get_by_tenant_id(self, tenant_id: int) -> list[ContractDTO]:
		return await self._get_by_tenant_id(tenant_id)

	async def get_by_status(self, status, limit: int = 10) -> list[ContractDTO]:
		return await self._get_by_status(status, limit)

	async def update(self, contract: ContractDTO) -> ContractDTO:
		return await self._update(contract)

	async def delete(self, contract_id: int) -> None:
		return await self._delete(contract_id)

	@abc.abstractmethod
	async def _add(self, contract: ContractDTO) -> ContractDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, contract_id: int) -> ContractDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> list[ContractDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_status(self, status, limit: int) -> list[ContractDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, contract: ContractDTO) -> ContractDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, contract_id: int) -> None:
		raise NotImplementedError


class ContractSqlAlchemyRepository(ContractAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, contract: ContractDTO) -> ContractDTO:
		dumped = contract.model_dump(exclude={"id"}, exclude_none=False, exclude_unset=False)
		contract_obj = Contract(**dumped)
		self.session.add(contract_obj)
		await self.session.flush()
		await self.session.refresh(contract_obj)
		return ContractDTO.model_validate(contract_obj)

	async def _get(self, contract_id: int) -> ContractDTO | None:
		query = select(Contract).where(Contract.id == contract_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return ContractDTO.model_validate(obj)

	async def _get_by_tenant_id(self, tenant_id: int) -> list[ContractDTO]:
		query = select(Contract).where(Contract.tenant_id == tenant_id).order_by(
			Contract.contract_start_date.desc(),
			Contract.created_at.desc()
		)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ContractDTO.model_validate(obj) for obj in objs]

	async def _get_by_status(self, status, limit: int = 10) -> list[ContractDTO]:
		query = select(Contract).where(Contract.status == status).limit(limit)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ContractDTO.model_validate(obj) for obj in objs]

	async def _update(self, contract: ContractDTO) -> ContractDTO:
		if contract.id is None:
			raise ValueError("Contract ID is required for update")
		query = select(Contract).where(Contract.id == contract.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"Contract with ID {contract.id} not found")
		
		# Update fields - exclude id, created_at, and updated_at
		update_data = contract.model_dump(exclude={"id", "created_at", "updated_at"}, exclude_none=False, exclude_unset=False)
		
		for key, value in update_data.items():
			setattr(obj, key, value)
		
		await self.session.flush()
		await self.session.refresh(obj)
		return ContractDTO.model_validate(obj)

	async def _delete(self, contract_id: int) -> None:
		stmt = delete(Contract).where(Contract.id == contract_id)
		await self.session.execute(stmt)


class ContractFileAbstractRepository(abc.ABC):
	async def add(self, contract_file: ContractFileDTO) -> ContractFileDTO:
		return await self._add(contract_file)

	async def get(self, file_id: int) -> ContractFileDTO | None:
		return await self._get(file_id)

	async def get_by_contract_id(self, contract_id: int) -> list[ContractFileDTO]:
		return await self._get_by_contract_id(contract_id)

	async def update(self, contract_file: ContractFileDTO) -> ContractFileDTO:
		return await self._update(contract_file)

	async def delete(self, file_id: int) -> None:
		return await self._delete(file_id)

	@abc.abstractmethod
	async def _add(self, contract_file: ContractFileDTO) -> ContractFileDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, file_id: int) -> ContractFileDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_contract_id(self, contract_id: int) -> list[ContractFileDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, contract_file: ContractFileDTO) -> ContractFileDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, file_id: int) -> None:
		raise NotImplementedError


class ContractFileSqlAlchemyRepository(ContractFileAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, contract_file: ContractFileDTO) -> ContractFileDTO:
		file = ContractFile(**contract_file.model_dump(exclude={"id"}))
		self.session.add(file)
		await self.session.flush()
		await self.session.refresh(file)
		return ContractFileDTO.model_validate(file)

	async def _get(self, file_id: int) -> ContractFileDTO | None:
		query = select(ContractFile).where(ContractFile.id == file_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return ContractFileDTO.model_validate(obj)

	async def _get_by_contract_id(self, contract_id: int) -> list[ContractFileDTO]:
		query = select(ContractFile).where(ContractFile.contract_id == contract_id).order_by(
			ContractFile.created_at.desc()
		)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ContractFileDTO.model_validate(obj) for obj in objs]

	async def _update(self, contract_file: ContractFileDTO) -> ContractFileDTO:
		if contract_file.id is None:
			raise ValueError("ContractFile ID is required for update")
		query = select(ContractFile).where(ContractFile.id == contract_file.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"ContractFile with ID {contract_file.id} not found")
		
		obj.file_url = contract_file.file_url
		obj.file_type = contract_file.file_type
		obj.source = contract_file.source
		obj.ocr_text = contract_file.ocr_text
		
		await self.session.flush()
		await self.session.refresh(obj)
		return ContractFileDTO.model_validate(obj)

	async def _delete(self, file_id: int) -> None:
		stmt = delete(ContractFile).where(ContractFile.id == file_id)
		await self.session.execute(stmt)


class ContractHistoryAbstractRepository(abc.ABC):
	async def add(self, history: ContractHistoryDTO) -> ContractHistoryDTO:
		return await self._add(history)

	async def get_by_contract_id(self, contract_id: int) -> list[ContractHistoryDTO]:
		return await self._get_by_contract_id(contract_id)

	@abc.abstractmethod
	async def _add(self, history: ContractHistoryDTO) -> ContractHistoryDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_contract_id(self, contract_id: int) -> list[ContractHistoryDTO]:
		raise NotImplementedError


class ContractHistorySqlAlchemyRepository(ContractHistoryAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, history: ContractHistoryDTO) -> ContractHistoryDTO:
		history_obj = ContractHistory(**history.model_dump(exclude={"id"}))
		self.session.add(history_obj)
		await self.session.flush()
		await self.session.refresh(history_obj)
		return ContractHistoryDTO.model_validate(history_obj)

	async def _get_by_contract_id(self, contract_id: int) -> list[ContractHistoryDTO]:
		query = select(ContractHistory).where(
			ContractHistory.contract_id == contract_id
		).order_by(ContractHistory.update_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ContractHistoryDTO.model_validate(obj) for obj in objs]


class ContractInvoiceAbstractRepository(abc.ABC):
	async def add(self, link: ContractInvoiceDTO) -> ContractInvoiceDTO:
		return await self._add(link)

	async def get_by_contract_id(self, contract_id: int) -> list[ContractInvoiceDTO]:
		return await self._get_by_contract_id(contract_id)

	async def get_by_invoice_id(self, invoice_id: int) -> list[ContractInvoiceDTO]:
		return await self._get_by_invoice_id(invoice_id)

	async def delete(self, link_id: int) -> None:
		return await self._delete(link_id)

	async def delete_by_ids(self, contract_id: int, invoice_id: int) -> None:
		return await self._delete_by_ids(contract_id, invoice_id)

	@abc.abstractmethod
	async def _add(self, link: ContractInvoiceDTO) -> ContractInvoiceDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_contract_id(self, contract_id: int) -> list[ContractInvoiceDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_invoice_id(self, invoice_id: int) -> list[ContractInvoiceDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, link_id: int) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete_by_ids(self, contract_id: int, invoice_id: int) -> None:
		raise NotImplementedError


class ContractInvoiceSqlAlchemyRepository(ContractInvoiceAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, link: ContractInvoiceDTO) -> ContractInvoiceDTO:
		link_obj = ContractInvoice(**link.model_dump(exclude={"id"}))
		self.session.add(link_obj)
		await self.session.flush()
		await self.session.refresh(link_obj)
		return ContractInvoiceDTO.model_validate(link_obj)

	async def _get_by_contract_id(self, contract_id: int) -> list[ContractInvoiceDTO]:
		query = select(ContractInvoice).where(
			ContractInvoice.contract_id == contract_id
		).order_by(ContractInvoice.linked_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ContractInvoiceDTO.model_validate(obj) for obj in objs]

	async def _get_by_invoice_id(self, invoice_id: int) -> list[ContractInvoiceDTO]:
		query = select(ContractInvoice).where(
			ContractInvoice.invoice_id == invoice_id
		).order_by(ContractInvoice.linked_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [ContractInvoiceDTO.model_validate(obj) for obj in objs]

	async def _delete(self, link_id: int) -> None:
		stmt = delete(ContractInvoice).where(ContractInvoice.id == link_id)
		await self.session.execute(stmt)

	async def _delete_by_ids(self, contract_id: int, invoice_id: int) -> None:
		stmt = delete(ContractInvoice).where(
			ContractInvoice.contract_id == contract_id,
			ContractInvoice.invoice_id == invoice_id,
		)
		await self.session.execute(stmt)

