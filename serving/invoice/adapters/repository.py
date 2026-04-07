import abc

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from serving.invoice.adapters import orm
from serving.invoice.adapters.orm import Invoice, InvoiceFile, InvoiceEvent, InvoiceLine
from serving.invoice.dto.schemas import InvoiceDTO, InvoiceFileDTO, InvoiceEventDTO, InvoiceLineDTO


class InvoiceAbstractRepository(abc.ABC):
	async def add(self, invoice: InvoiceDTO) -> InvoiceDTO:
		return await self._add(invoice)

	async def get(self, invoice_id: int) -> InvoiceDTO | None:
		return await self._get(invoice_id)

	async def get_by_tenant_id(self, tenant_id: int) -> list[InvoiceDTO]:
		return await self._get_by_tenant_id(tenant_id)

	async def get_by_status(self, status, limit: int = 10) -> list[InvoiceDTO]:
		return await self._get_by_status(status, limit)

	async def update(self, invoice: InvoiceDTO) -> InvoiceDTO:
		return await self._update(invoice)

	async def delete(self, invoice_id: int) -> None:
		return await self._delete(invoice_id)

	@abc.abstractmethod
	async def _add(self, invoice: InvoiceDTO) -> InvoiceDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, invoice_id: int) -> InvoiceDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_tenant_id(self, tenant_id: int) -> list[InvoiceDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_status(self, status, limit: int) -> list[InvoiceDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, invoice: InvoiceDTO) -> InvoiceDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, invoice_id: int) -> None:
		raise NotImplementedError


class InvoiceFileAbstractRepository(abc.ABC):
	async def add(self, invoice_file: InvoiceFileDTO) -> InvoiceFileDTO:
		return await self._add(invoice_file)

	async def get_by_invoice_id(self, invoice_id: int) -> list[InvoiceFileDTO]:
		return await self._get_by_invoice_id(invoice_id)

	async def update(self, invoice_file: InvoiceFileDTO) -> InvoiceFileDTO:
		return await self._update(invoice_file)

	async def delete_by_invoice_id(self, invoice_id: int) -> None:
		return await self._delete_by_invoice_id(invoice_id)

	@abc.abstractmethod
	async def _add(self, invoice_file: InvoiceFileDTO) -> InvoiceFileDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_invoice_id(self, invoice_id: int) -> list[InvoiceFileDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, invoice_file: InvoiceFileDTO) -> InvoiceFileDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete_by_invoice_id(self, invoice_id: int) -> None:
		raise NotImplementedError


class InvoiceSqlAlchemyRepository(InvoiceAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, invoice: InvoiceDTO) -> InvoiceDTO:
		inv = Invoice(**invoice.model_dump(exclude={"id"}))
		self.session.add(inv)
		await self.session.flush()
		await self.session.refresh(inv)
		# Преобразуем ORM объект в словарь для обратной совместимости
		invoice_dict = {
			"id": inv.id,
			"supplier_name": inv.supplier_name,
			"invoice_date": inv.invoice_date,
			"total_amount": inv.total_amount,
			"vat_amount": inv.vat_amount,
			"currency": inv.currency,
			"status": inv.status,
			"usali_categories_summary": inv.usali_categories_summary,
			"classification_confidence": inv.classification_confidence,
			"ai_reasoning_summary": inv.ai_reasoning_summary,
			"uploaded_by": inv.uploaded_by,
			"tenant_id": inv.tenant_id,
		}
		return InvoiceDTO.model_validate(invoice_dict)

	async def _get(self, invoice_id: int) -> InvoiceDTO | None:
		query = select(Invoice).where(Invoice.id == invoice_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		# Преобразуем ORM объект в словарь для обратной совместимости
		# Debug: Log the ORM object's supplier_name
		from serving.logging_setup import get_logger
		logger = get_logger()
		logger.info(f"[InvoiceRepository._get] Invoice {invoice_id}: ORM obj.supplier_name={obj.supplier_name}, type={type(obj.supplier_name)}")
		
		invoice_dict = {
			"id": obj.id,
			"supplier_name": obj.supplier_name,
			"invoice_date": obj.invoice_date,
			"total_amount": obj.total_amount,
			"vat_amount": obj.vat_amount,
			"currency": obj.currency,
			"status": obj.status,
			"usali_categories_summary": obj.usali_categories_summary,
			"classification_confidence": obj.classification_confidence,
			"ai_reasoning_summary": obj.ai_reasoning_summary,
			"uploaded_by": obj.uploaded_by,
			"tenant_id": obj.tenant_id,
		}
		logger.info(f"[InvoiceRepository._get] Invoice {invoice_id}: invoice_dict['supplier_name']={invoice_dict.get('supplier_name')}")
		dto = InvoiceDTO.model_validate(invoice_dict)
		logger.info(f"[InvoiceRepository._get] Invoice {invoice_id}: DTO supplier_name={dto.supplier_name}")
		return dto

	async def _get_by_tenant_id(self, tenant_id: int) -> list[InvoiceDTO]:
		query = select(Invoice).where(Invoice.tenant_id == tenant_id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		invoices = []
		for obj in objs:
			# Преобразуем ORM объект в словарь для обратной совместимости
			invoice_dict = {
				"id": obj.id,
				"supplier_name": obj.supplier_name,
				"invoice_date": obj.invoice_date,
				"total_amount": obj.total_amount,
				"vat_amount": obj.vat_amount,
				"currency": obj.currency,
				"status": obj.status,
				"usali_categories_summary": obj.usali_categories_summary,
				"classification_confidence": obj.classification_confidence,
				"ai_reasoning_summary": obj.ai_reasoning_summary,
				"uploaded_by": obj.uploaded_by,
				"tenant_id": obj.tenant_id,
			}
			invoices.append(InvoiceDTO.model_validate(invoice_dict))
		return invoices

	async def _get_by_status(self, status, limit: int = 10) -> list[InvoiceDTO]:
		query = select(Invoice).where(Invoice.status == status).limit(limit)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		invoices = []
		for obj in objs:
			invoice_dict = {
				"id": obj.id,
				"supplier_name": obj.supplier_name,
				"invoice_date": obj.invoice_date,
				"total_amount": obj.total_amount,
				"vat_amount": obj.vat_amount,
				"currency": obj.currency,
				"status": obj.status,
				"usali_categories_summary": obj.usali_categories_summary,
				"classification_confidence": obj.classification_confidence,
				"ai_reasoning_summary": obj.ai_reasoning_summary,
				"uploaded_by": obj.uploaded_by,
				"tenant_id": obj.tenant_id,
			}
			invoices.append(InvoiceDTO.model_validate(invoice_dict))
		return invoices

	async def _update(self, invoice: InvoiceDTO) -> InvoiceDTO:
		if invoice.id is None:
			raise ValueError("Invoice ID is required for update")
		query = select(Invoice).where(Invoice.id == invoice.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"Invoice with ID {invoice.id} not found")
		
		# Обновляем поля
		obj.supplier_name = invoice.supplier_name
		obj.invoice_date = invoice.invoice_date
		obj.total_amount = invoice.total_amount
		obj.vat_amount = invoice.vat_amount
		obj.currency = invoice.currency
		obj.status = invoice.status
		obj.usali_categories_summary = invoice.usali_categories_summary
		obj.classification_confidence = invoice.classification_confidence
		obj.ai_reasoning_summary = invoice.ai_reasoning_summary
		# Можно обновить и другие поля, если нужно
		
		await self.session.flush()
		await self.session.refresh(obj)
		
		# Преобразуем ORM объект в словарь для обратной совместимости
		invoice_dict = {
			"id": obj.id,
			"supplier_name": obj.supplier_name,
			"invoice_date": obj.invoice_date,
			"total_amount": obj.total_amount,
			"vat_amount": obj.vat_amount,
			"currency": obj.currency,
			"status": obj.status,
			"usali_categories_summary": obj.usali_categories_summary,
			"classification_confidence": obj.classification_confidence,
			"ai_reasoning_summary": obj.ai_reasoning_summary,
			"uploaded_by": obj.uploaded_by,
			"tenant_id": obj.tenant_id,
		}
		return InvoiceDTO.model_validate(invoice_dict)

	async def _delete(self, invoice_id: int) -> None:
		stmt = delete(Invoice).where(Invoice.id == invoice_id)
		await self.session.execute(stmt)


class InvoiceFileSqlAlchemyRepository(InvoiceFileAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, invoice_file: InvoiceFileDTO) -> InvoiceFileDTO:
		file = InvoiceFile(**invoice_file.model_dump(exclude={"id"}))
		self.session.add(file)
		await self.session.flush()
		await self.session.refresh(file)
		return InvoiceFileDTO.model_validate(file)

	async def _get_by_invoice_id(self, invoice_id: int) -> list[InvoiceFileDTO]:
		query = select(InvoiceFile).where(InvoiceFile.invoice_id == invoice_id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [InvoiceFileDTO.model_validate(obj) for obj in objs]

	async def _update(self, invoice_file: InvoiceFileDTO) -> InvoiceFileDTO:
		if invoice_file.id is None:
			raise ValueError("InvoiceFile ID is required for update")
		query = select(InvoiceFile).where(InvoiceFile.id == invoice_file.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"InvoiceFile with ID {invoice_file.id} not found")
		
		obj.file_url = invoice_file.file_url
		obj.file_type = invoice_file.file_type
		obj.source = invoice_file.source
		obj.ocr_text = invoice_file.ocr_text
		
		await self.session.flush()
		await self.session.refresh(obj)
		return InvoiceFileDTO.model_validate(obj)

	async def _delete_by_invoice_id(self, invoice_id: int) -> None:
		stmt = delete(InvoiceFile).where(InvoiceFile.invoice_id == invoice_id)
		await self.session.execute(stmt)


class InvoiceEventAbstractRepository(abc.ABC):
	async def add(self, event: InvoiceEventDTO) -> InvoiceEventDTO:
		return await self._add(event)

	async def get_by_invoice_id(self, invoice_id: int) -> list[InvoiceEventDTO]:
		return await self._get_by_invoice_id(invoice_id)

	@abc.abstractmethod
	async def _add(self, event: InvoiceEventDTO) -> InvoiceEventDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_invoice_id(self, invoice_id: int) -> list[InvoiceEventDTO]:
		raise NotImplementedError


class InvoiceEventSqlAlchemyRepository(InvoiceEventAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, event: InvoiceEventDTO) -> InvoiceEventDTO:
		event_obj = InvoiceEvent(**event.model_dump(exclude={"id", "created_at"}))
		self.session.add(event_obj)
		await self.session.flush()
		await self.session.refresh(event_obj)
		# Преобразуем ORM объект в словарь, конвертируя datetime в строку
		event_dict = {
			"id": event_obj.id,
			"invoice_id": event_obj.invoice_id,
			"event_type": event_obj.event_type,
			"user_id": event_obj.user_id,
			"description": event_obj.description,
			"event_metadata": event_obj.event_metadata,
			"created_at": event_obj.created_at.isoformat() if event_obj.created_at else None,
		}
		event_dto = InvoiceEventDTO.model_validate(event_dict)
		return event_dto

	async def _get_by_invoice_id(self, invoice_id: int) -> list[InvoiceEventDTO]:
		query = select(InvoiceEvent).where(InvoiceEvent.invoice_id == invoice_id).order_by(InvoiceEvent.created_at.desc())
		result = await self.session.execute(query)
		objs = result.scalars().all()
		events = []
		for obj in objs:
			# Преобразуем ORM объект в словарь, конвертируя datetime в строку
			event_dict = {
				"id": obj.id,
				"invoice_id": obj.invoice_id,
				"event_type": obj.event_type,
				"user_id": obj.user_id,
				"description": obj.description,
				"event_metadata": obj.event_metadata,
				"created_at": obj.created_at.isoformat() if obj.created_at else None,
			}
			event_dto = InvoiceEventDTO.model_validate(event_dict)
			events.append(event_dto)
		return events


class InvoiceLineAbstractRepository(abc.ABC):
	async def add(self, invoice_line: InvoiceLineDTO) -> InvoiceLineDTO:
		return await self._add(invoice_line)

	async def get(self, line_id: int) -> InvoiceLineDTO | None:
		return await self._get(line_id)

	async def get_by_invoice_id(self, invoice_id: int) -> list[InvoiceLineDTO]:
		return await self._get_by_invoice_id(invoice_id)

	async def update(self, invoice_line: InvoiceLineDTO) -> InvoiceLineDTO:
		return await self._update(invoice_line)

	async def delete(self, line_id: int) -> None:
		return await self._delete(line_id)

	@abc.abstractmethod
	async def _add(self, invoice_line: InvoiceLineDTO) -> InvoiceLineDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get(self, line_id: int) -> InvoiceLineDTO | None:
		raise NotImplementedError

	@abc.abstractmethod
	async def _get_by_invoice_id(self, invoice_id: int) -> list[InvoiceLineDTO]:
		raise NotImplementedError

	@abc.abstractmethod
	async def _update(self, invoice_line: InvoiceLineDTO) -> InvoiceLineDTO:
		raise NotImplementedError

	@abc.abstractmethod
	async def _delete(self, line_id: int) -> None:
		raise NotImplementedError


class InvoiceLineSqlAlchemyRepository(InvoiceLineAbstractRepository):
	def __init__(self, session: AsyncSession) -> None:
		super().__init__()
		self.session = session

	async def _add(self, invoice_line: InvoiceLineDTO) -> InvoiceLineDTO:
		line = InvoiceLine(**invoice_line.model_dump(exclude={"id"}))
		self.session.add(line)
		await self.session.flush()
		await self.session.refresh(line)
		return InvoiceLineDTO.model_validate(line)

	async def _get(self, line_id: int) -> InvoiceLineDTO | None:
		query = select(InvoiceLine).where(InvoiceLine.id == line_id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			return None
		return InvoiceLineDTO.model_validate(obj)

	async def _get_by_invoice_id(self, invoice_id: int) -> list[InvoiceLineDTO]:
		query = select(InvoiceLine).where(InvoiceLine.invoice_id == invoice_id).order_by(InvoiceLine.id)
		result = await self.session.execute(query)
		objs = result.scalars().all()
		return [InvoiceLineDTO.model_validate(obj) for obj in objs]

	async def _update(self, invoice_line: InvoiceLineDTO) -> InvoiceLineDTO:
		if invoice_line.id is None:
			raise ValueError("Invoice line ID is required for update")
		query = select(InvoiceLine).where(InvoiceLine.id == invoice_line.id)
		result = await self.session.execute(query)
		obj = result.scalars().first()
		if obj is None:
			raise ValueError(f"Invoice line with ID {invoice_line.id} not found")
		
		# Обновляем поля
		for key, value in invoice_line.model_dump(exclude={"id"}).items():
			setattr(obj, key, value)
		
		await self.session.flush()
		await self.session.refresh(obj)
		return InvoiceLineDTO.model_validate(obj)

	async def _delete(self, line_id: int) -> None:
		stmt = delete(InvoiceLine).where(InvoiceLine.id == line_id)
		await self.session.execute(stmt)

