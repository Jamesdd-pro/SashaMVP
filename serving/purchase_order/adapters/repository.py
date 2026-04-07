import abc
from datetime import datetime

from sqlalchemy import select, delete, update, func
from sqlalchemy.ext.asyncio import AsyncSession

from serving.purchase_order.adapters import orm
from serving.purchase_order.adapters.orm import PurchaseOrder, AddressPreset, PurchaseOrderHistory, PurchaseOrderFile, PurchaseOrderInvoice
from serving.purchase_order.dto.schemas import (
	PurchaseOrderDTO,
	AddressPresetDTO,
	PurchaseOrderHistoryDTO,
	PurchaseOrderFileDTO,
	PurchaseOrderInvoiceDTO,
)
from serving.logging_setup import get_logger

logger = get_logger()


class PurchaseOrderAbstractRepository(abc.ABC):
	async def add(self, purchase_order: PurchaseOrderDTO) -> PurchaseOrderDTO:
		return await self._add(purchase_order)

	async def get(self, purchase_order_id: int) -> PurchaseOrderDTO | None:
		return await self._get(purchase_order_id)

	async def get_by_tenant_id(self, tenant_id: int) -> list[PurchaseOrderDTO]:
		return await self._get_by_tenant_id(tenant_id)

	async def update(self, purchase_order: PurchaseOrderDTO) -> PurchaseOrderDTO:
		return await self._update(purchase_order)

	async def delete(self, purchase_order_id: int) -> None:
		return await self._delete(purchase_order_id)

	@abc.abstractmethod
	async def _add(self, purchase_order: PurchaseOrderDTO) -> PurchaseOrderDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, purchase_order_id: int) -> PurchaseOrderDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> list[PurchaseOrderDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, purchase_order: PurchaseOrderDTO) -> PurchaseOrderDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, purchase_order_id: int) -> None:
		raise NotImplementedError


class PurchaseOrderSqlAlchemyRepository(PurchaseOrderAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, purchase_order: PurchaseOrderDTO) -> PurchaseOrderDTO:
		# Use exclude_none=False and exclude_unset=False to ensure all values are included
		dumped = purchase_order.model_dump(exclude={"id"}, exclude_none=False, exclude_unset=False)
		logger.info(f"Repository _add: sn_number in DTO: {purchase_order.sn_number}")
		logger.info(f"Repository _add: sn_number in dumped data: {dumped.get('sn_number')}")
		logger.info(f"Repository _add: category in DTO: {purchase_order.category}")
		logger.info(f"Repository _add: category in dumped data: {dumped.get('category')}")
		logger.info(f"Repository _add: full dumped data keys: {list(dumped.keys())}")
		
		# Explicitly ensure category is included - convert empty string to None
		category_value = purchase_order.category
		if category_value == "":
			category_value = None
		dumped['category'] = category_value
		logger.info(f"Repository _add: category after processing: {dumped.get('category')}")
		
		# Ensure sn_number is included (convert empty string to None if needed)
		sn_number_value = purchase_order.sn_number
		if sn_number_value == "":
			sn_number_value = None
		dumped['sn_number'] = sn_number_value
		logger.info(f"Repository _add: sn_number after processing: {dumped.get('sn_number')}")
		
		po = PurchaseOrder(**dumped)
		logger.info(f"Repository _add: sn_number in ORM object before flush: {po.sn_number}")
		logger.info(f"Repository _add: category in ORM object before flush: {po.category}")
		self.session.add(po)
		await self.session.flush()
		logger.info(f"Repository _add: sn_number in ORM object after flush: {po.sn_number}")
		logger.info(f"Repository _add: category in ORM object after flush: {po.category}")
		await self.session.refresh(po)
		logger.info(f"Repository _add: sn_number after refresh: {po.sn_number}")
		logger.info(f"Repository _add: category after refresh: {po.category}")
		
		# Verify from database directly
		from sqlalchemy import select
		verify_query = select(PurchaseOrder.sn_number, PurchaseOrder.category).where(PurchaseOrder.id == po.id)
		verify_result = await self.session.execute(verify_query)
		db_row = verify_result.first()
		logger.info(f"Repository _add: sn_number from direct DB query: {db_row[0] if db_row else None}")
		logger.info(f"Repository _add: category from direct DB query: {db_row[1] if db_row else None}")
		
		return PurchaseOrderDTO.model_validate(po)

	async def _get(self, purchase_order_id: int) -> PurchaseOrderDTO | None:
		query = select(PurchaseOrder).where(PurchaseOrder.id == purchase_order_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return PurchaseOrderDTO.model_validate(obj)

	async def _get_by_tenant_id(self, tenant_id: int) -> list[PurchaseOrderDTO]:
		query = select(PurchaseOrder).where(PurchaseOrder.tenant_id == tenant_id).order_by(
			PurchaseOrder.order_date.desc(),
			PurchaseOrder.created_at.desc()
		)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [PurchaseOrderDTO.model_validate(obj) for obj in objs]

	async def _update(self, purchase_order: PurchaseOrderDTO) -> PurchaseOrderDTO:
		if purchase_order.id is None:
			raise ValueError("Purchase order ID is required for update")
		query = select(PurchaseOrder).where(PurchaseOrder.id == purchase_order.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"Purchase order with ID {purchase_order.id} not found")
		
		# Update fields - exclude id, created_at, and updated_at (updated_at will be set by onupdate)
		# Use exclude_none=False to ensure None values are included (for clearing fields)
		update_data = purchase_order.model_dump(exclude={"id", "created_at", "updated_at"}, exclude_none=False, exclude_unset=False)
		logger.info(f"Repository _update: sn_number in DTO: {purchase_order.sn_number}")
		logger.info(f"Repository _update: sn_number in update_data: {update_data.get('sn_number')}")
		logger.info(f"Repository _update: full update_data keys: {list(update_data.keys())}")
		
		for key, value in update_data.items():
			setattr(obj, key, value)
		
		logger.info(f"Repository _update: sn_number in ORM object before flush: {obj.sn_number}")
		await self.session.flush()
		logger.info(f"Repository _update: sn_number in ORM object after flush: {obj.sn_number}")
		await self.session.refresh(obj)
		logger.info(f"Repository _update: sn_number after refresh: {obj.sn_number}")
		return PurchaseOrderDTO.model_validate(obj)

	async def _delete(self, purchase_order_id: int) -> None:
		stmt = delete(PurchaseOrder).where(PurchaseOrder.id == purchase_order_id)
		await self.session.execute(stmt)


class AddressPresetAbstractRepository(abc.ABC):
	async def add(self, address_preset: AddressPresetDTO) -> AddressPresetDTO:
		return await self._add(address_preset)

	async def get(self, address_preset_id: int) -> AddressPresetDTO | None:
		return await self._get(address_preset_id)

	async def get_by_tenant_id(self, tenant_id: int) -> list[AddressPresetDTO]:
		return await self._get_by_tenant_id(tenant_id)

	async def update(self, address_preset: AddressPresetDTO) -> AddressPresetDTO:
		return await self._update(address_preset)

	async def delete(self, address_preset_id: int) -> None:
		return await self._delete(address_preset_id)

	@abc.abstractmethod
	async def _add(self, address_preset: AddressPresetDTO) -> AddressPresetDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, address_preset_id: int) -> AddressPresetDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> list[AddressPresetDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, address_preset: AddressPresetDTO) -> AddressPresetDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, address_preset_id: int) -> None:
		raise NotImplementedError


class AddressPresetSqlAlchemyRepository(AddressPresetAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, address_preset: AddressPresetDTO) -> AddressPresetDTO:
		ap = AddressPreset(**address_preset.model_dump(exclude={"id"}))
		self.session.add(ap)
		await self.session.flush()
		await self.session.refresh(ap)
		return AddressPresetDTO.model_validate(ap)

	async def _get(self, address_preset_id: int) -> AddressPresetDTO | None:
		query = select(AddressPreset).where(AddressPreset.id == address_preset_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return AddressPresetDTO.model_validate(obj)

	async def _get_by_tenant_id(self, tenant_id: int) -> list[AddressPresetDTO]:
		query = select(AddressPreset).where(AddressPreset.tenant_id == tenant_id).order_by(AddressPreset.name)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [AddressPresetDTO.model_validate(obj) for obj in objs]

	async def _update(self, address_preset: AddressPresetDTO) -> AddressPresetDTO:
		if address_preset.id is None:
			raise ValueError("Address preset ID is required for update")
		
		# Get update data excluding id, created_at, and updated_at
		# created_at should never change, updated_at will be set explicitly
		update_data = address_preset.model_dump(exclude={"id", "created_at", "updated_at"})
		
		# Use UPDATE statement with explicit updated_at to avoid NULL constraint violation
		stmt = (
			update(AddressPreset)
			.where(AddressPreset.id == address_preset.id)
			.values(**update_data, updated_at=func.now())
		)
		await self.session.execute(stmt)
		
		# Refresh to get updated object with database-set updated_at
		query = select(AddressPreset).where(AddressPreset.id == address_preset.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"Address preset with ID {address_preset.id} not found")
		
		return AddressPresetDTO.model_validate(obj)

	async def _delete(self, address_preset_id: int) -> None:
		stmt = delete(AddressPreset).where(AddressPreset.id == address_preset_id)
		await self.session.execute(stmt)


class PurchaseOrderHistoryAbstractRepository(abc.ABC):
	async def add(self, history: PurchaseOrderHistoryDTO) -> PurchaseOrderHistoryDTO:
		return await self._add(history)

	async def get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderHistoryDTO]:
		return await self._get_by_purchase_order_id(purchase_order_id)

	@abc.abstractmethod
	async def _add(self, history: PurchaseOrderHistoryDTO) -> PurchaseOrderHistoryDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderHistoryDTO]:
		raise NotImplementedError


class PurchaseOrderHistorySqlAlchemyRepository(PurchaseOrderHistoryAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, history: PurchaseOrderHistoryDTO) -> PurchaseOrderHistoryDTO:
		history_obj = PurchaseOrderHistory(**history.model_dump(exclude={"id"}))
		self.session.add(history_obj)
		await self.session.flush()
		await self.session.refresh(history_obj)
		return PurchaseOrderHistoryDTO.model_validate(history_obj)

	async def _get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderHistoryDTO]:
		query = select(PurchaseOrderHistory).where(
			PurchaseOrderHistory.purchase_order_id == purchase_order_id
		).order_by(PurchaseOrderHistory.update_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [PurchaseOrderHistoryDTO.model_validate(obj) for obj in objs]


class PurchaseOrderFileAbstractRepository(abc.ABC):
	async def add(self, file: PurchaseOrderFileDTO) -> PurchaseOrderFileDTO:
		return await self._add(file)

	async def get(self, file_id: int) -> PurchaseOrderFileDTO | None:
		return await self._get(file_id)

	async def get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderFileDTO]:
		return await self._get_by_purchase_order_id(purchase_order_id)

	async def delete(self, file_id: int) -> None:
		return await self._delete(file_id)

	@abc.abstractmethod
	async def _add(self, file: PurchaseOrderFileDTO) -> PurchaseOrderFileDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, file_id: int) -> PurchaseOrderFileDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderFileDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, file_id: int) -> None:
		raise NotImplementedError


class PurchaseOrderFileSqlAlchemyRepository(PurchaseOrderFileAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, file: PurchaseOrderFileDTO) -> PurchaseOrderFileDTO:
		file_obj = PurchaseOrderFile(**file.model_dump(exclude={"id"}))
		self.session.add(file_obj)
		await self.session.flush()
		await self.session.refresh(file_obj)
		return PurchaseOrderFileDTO.model_validate(file_obj)

	async def _get(self, file_id: int) -> PurchaseOrderFileDTO | None:
		query = select(PurchaseOrderFile).where(PurchaseOrderFile.id == file_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return PurchaseOrderFileDTO.model_validate(obj)

	async def _get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderFileDTO]:
		query = select(PurchaseOrderFile).where(
			PurchaseOrderFile.purchase_order_id == purchase_order_id
		).order_by(PurchaseOrderFile.uploaded_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [PurchaseOrderFileDTO.model_validate(obj) for obj in objs]

	async def _delete(self, file_id: int) -> None:
		stmt = delete(PurchaseOrderFile).where(PurchaseOrderFile.id == file_id)
		await self.session.execute(stmt)


class PurchaseOrderInvoiceAbstractRepository(abc.ABC):
	async def add(self, link: PurchaseOrderInvoiceDTO) -> PurchaseOrderInvoiceDTO:
		return await self._add(link)

	async def get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderInvoiceDTO]:
		return await self._get_by_purchase_order_id(purchase_order_id)

	async def get_by_invoice_id(self, invoice_id: int) -> list[PurchaseOrderInvoiceDTO]:
		return await self._get_by_invoice_id(invoice_id)

	async def delete(self, link_id: int) -> None:
		return await self._delete(link_id)

	async def delete_by_ids(self, purchase_order_id: int, invoice_id: int) -> None:
		return await self._delete_by_ids(purchase_order_id, invoice_id)

	@abc.abstractmethod
	async def _add(self, link: PurchaseOrderInvoiceDTO) -> PurchaseOrderInvoiceDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderInvoiceDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_invoice_id(self, invoice_id: int) -> list[PurchaseOrderInvoiceDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, link_id: int) -> None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete_by_ids(self, purchase_order_id: int, invoice_id: int) -> None:
		raise NotImplementedError


class PurchaseOrderInvoiceSqlAlchemyRepository(PurchaseOrderInvoiceAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, link: PurchaseOrderInvoiceDTO) -> PurchaseOrderInvoiceDTO:
		link_obj = PurchaseOrderInvoice(**link.model_dump(exclude={"id"}))
		self.session.add(link_obj)
		await self.session.flush()
		await self.session.refresh(link_obj)
		return PurchaseOrderInvoiceDTO.model_validate(link_obj)

	async def _get_by_purchase_order_id(self, purchase_order_id: int) -> list[PurchaseOrderInvoiceDTO]:
		query = select(PurchaseOrderInvoice).where(
			PurchaseOrderInvoice.purchase_order_id == purchase_order_id
		).order_by(PurchaseOrderInvoice.linked_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [PurchaseOrderInvoiceDTO.model_validate(obj) for obj in objs]

	async def _get_by_invoice_id(self, invoice_id: int) -> list[PurchaseOrderInvoiceDTO]:
		query = select(PurchaseOrderInvoice).where(
			PurchaseOrderInvoice.invoice_id == invoice_id
		).order_by(PurchaseOrderInvoice.linked_date.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [PurchaseOrderInvoiceDTO.model_validate(obj) for obj in objs]

	async def _delete(self, link_id: int) -> None:
		stmt = delete(PurchaseOrderInvoice).where(PurchaseOrderInvoice.id == link_id)
		await self.session.execute(stmt)

	async def _delete_by_ids(self, purchase_order_id: int, invoice_id: int) -> None:
		stmt = delete(PurchaseOrderInvoice).where(
			PurchaseOrderInvoice.purchase_order_id == purchase_order_id,
			PurchaseOrderInvoice.invoice_id == invoice_id,
		)
		await self.session.execute(stmt)

