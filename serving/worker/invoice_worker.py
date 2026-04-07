"""
Invoice Worker - Background service for parsing invoices.

Periodically fetches invoices with status NEW and processes them:
1. Downloads file from MinIO
2. Parses invoice data using OCR + LLM
3. Creates invoice lines
4. Updates invoice status to REVIEW
"""

import asyncio
import logging
from datetime import date
from decimal import Decimal
from typing import List, Optional

# Import all models to ensure SQLAlchemy relationships are registered
import serving.models  # noqa: F401

from serving.config import settings
from serving.invoice.dto.schemas import (
    InvoiceDTO,
    InvoiceEventDTO,
    InvoiceEventTypeEnum,
    InvoiceFileDTO,
    InvoiceLineDTO,
    InvoiceStatusEnum,
)
from serving.invoice.service_layer.invoice_parser import parse_invoice, InvoiceParserResult
from serving.invoice.service_layer.gemini_context import GeminiContextManager
from serving.invoice.service_layer.uow import SqlAlchemyUoW
from serving.invoice.adapters.minio_client import MinioClient
from serving.tenant.dto.schemas import TenantAIContextDTO

logger = logging.getLogger(__name__)


MAX_PROCESSING_ATTEMPTS = 3  # Maximum retries before marking as FAILED


class InvoiceWorker:
    """Background worker for processing invoices."""
    
    def __init__(
        self,
        poll_interval: int = 5,
        batch_size: int = 10,
    ):
        """
        Initialize the worker.
        
        Args:
            poll_interval: Seconds between polling for new invoices
            batch_size: Maximum number of invoices to process per cycle
        """
        self.poll_interval = poll_interval
        self.batch_size = batch_size
        self.minio_client = MinioClient()
        self._running = False
        
    async def start(self):
        """Start the worker loop."""
        self._running = True
        print(f"[WORKER] Starting invoice worker (poll_interval={self.poll_interval}s, batch_size={self.batch_size})", flush=True)
        logger.info(f"[WORKER] Starting invoice worker (poll_interval={self.poll_interval}s, batch_size={self.batch_size})")
        
        while self._running:
            try:
                processed = await self._process_pending_invoices()
                if processed > 0:
                    print(f"[WORKER] Processed {processed} invoice(s)", flush=True)
                    logger.info(f"[WORKER] Processed {processed} invoice(s)")
            except Exception as e:
                print(f"[WORKER] Error in processing cycle: {e}", flush=True)
                logger.error(f"[WORKER] Error in processing cycle: {e}", exc_info=True)
            
            await asyncio.sleep(self.poll_interval)
    
    def stop(self):
        """Stop the worker loop."""
        logger.info("[WORKER] Stopping invoice worker...")
        self._running = False
    
    async def _process_pending_invoices(self) -> int:
        """
        Fetch and process pending invoices.
        
        Returns:
            Number of invoices processed
        """
        uow = SqlAlchemyUoW()
        
        async with uow:
            # Получаем инвойсы со статусом NEW
            pending_invoices = await uow.invoices.get_by_status(
                InvoiceStatusEnum.NEW,
                limit=self.batch_size
            )
            
            if not pending_invoices:
                return 0
            
            logger.info(f"[WORKER] Found {len(pending_invoices)} pending invoice(s)")
        
        processed_count = 0
        
        for invoice in pending_invoices:
            try:
                await self._process_single_invoice(invoice)
                processed_count += 1
            except Exception as e:
                logger.error(f"[WORKER] Failed to process invoice {invoice.id}: {e}", exc_info=True)
                # Помечаем как ошибку, но продолжаем обработку других
                await self._mark_invoice_error(invoice.id, str(e))
        
        return processed_count
    
    async def _process_single_invoice(self, invoice: InvoiceDTO):
        """Process a single invoice."""
        invoice_id = invoice.id
        tenant_id = invoice.tenant_id
        
        logger.info(f"[WORKER] Processing invoice {invoice_id} for tenant {tenant_id}")
        
        uow = SqlAlchemyUoW()
        
        # 1. Помечаем инвойс как PROCESSING (блокируем от других workers)
        async with uow:
            invoice.status = InvoiceStatusEnum.PROCESSING
            await uow.invoices.update(invoice)
            await uow.commit()
            logger.debug(f"[WORKER] Invoice {invoice_id} locked with status PROCESSING")
        
        # 2. Получаем файл инвойса
        async with uow:
            invoice_files = await uow.invoice_files.get_by_invoice_id(invoice_id)
            if not invoice_files:
                raise ValueError(f"No files found for invoice {invoice_id}")
            
            invoice_file = invoice_files[0]
        
        # 3. Загружаем файл из MinIO
        file_url = invoice_file.file_url
        # Убираем /api/invoices/files/ prefix
        minio_path = file_url.replace("/api/invoices/files/", "")
        
        logger.debug(f"[WORKER] Downloading file from MinIO: {minio_path}")
        file_bytes = await self.minio_client.download_file(minio_path)
        
        if not file_bytes:
            raise ValueError(f"Failed to download file from MinIO: {minio_path}")
        
        # 4. Определяем тип файла
        file_type_str = "pdf"
        if invoice_file.file_type:
            # file_type может быть enum или строкой
            ft = invoice_file.file_type
            file_type_str = (ft.value if hasattr(ft, 'value') else str(ft)).lower()
        
        # 5. Получаем контекст для парсинга
        correction_history = ""
        ai_context_prompt = ""
        usali_categories_list: List[dict] = []
        using_tenant_categories = False
        
        async with uow:
            # История правок
            correction_history = await self._get_tenant_correction_history(uow, tenant_id)
            
            # AI контекст
            try:
                ai_context = await uow.tenant_ai_contexts.get_by_tenant_id(tenant_id)
                if ai_context:
                    context_manager = GeminiContextManager()
                    ai_context_prompt = context_manager.build_context_prompt(ai_context)
                    logger.debug(f"[WORKER] Loaded AI context for tenant {tenant_id}")
            except Exception as e:
                logger.debug(f"[WORKER] AI context not available: {e}")
            
            # USALI категории
            usali_categories = await uow.usali_categories.get_all(tenant_id)
            if usali_categories:
                using_tenant_categories = True
                usali_categories_list = [
                    {"id": cat.id, "expense_name": cat.expense_name, "category": cat.category}
                    for cat in usali_categories
                ]
            else:
                usali_categories = await uow.usali_categories.get_all(tenant_id=None)
                if usali_categories:
                    usali_categories_list = [
                        {"id": cat.id, "expense_name": cat.expense_name, "category": cat.category}
                        for cat in usali_categories
                    ]
        
        # 6. Парсим инвойс
        logger.info(f"[WORKER] Parsing invoice {invoice_id}")
        parse_result: InvoiceParserResult = parse_invoice(
            file_bytes,
            file_type_str,
            correction_history=correction_history,
            usali_categories=usali_categories_list,
            ai_context_prompt=ai_context_prompt,
        )
        
        if parse_result.success:
            logger.info(
                f"[WORKER] Invoice {invoice_id} parsed: vendor={parse_result.vendor}, "
                f"total={parse_result.total_amount}, items={len(parse_result.items)}"
            )
        else:
            logger.warning(f"[WORKER] Invoice {invoice_id} parsing failed: {parse_result.error}")
        
        # 7. Обновляем invoice и создаём строки
        async with uow:
            # Обновляем invoice
            invoice.supplier_name = parse_result.vendor or "Unknown"
            invoice.invoice_date = parse_result.invoice_date or date.today()
            invoice.total_amount = parse_result.total_amount or Decimal("0.00")
            invoice.status = InvoiceStatusEnum.REVIEW
            invoice.classification_confidence = parse_result.confidence
            invoice.ai_reasoning_summary = self._build_ai_reasoning_summary(parse_result)
            
            await uow.invoices.update(invoice)
            
            # Обновляем OCR текст в файле
            invoice_file.ocr_text = parse_result.ocr_text
            await uow.invoice_files.update(invoice_file)
            
            # Создаём строки инвойса
            if parse_result.items:
                categories_by_id = {cat["id"]: cat for cat in usali_categories_list}
                
                for item in parse_result.items:
                    usali_category_id = item.get("usali_category_id")
                    
                    tenant_usali_cat_id = None
                    usali_category_name = None
                    
                    if usali_category_id and usali_category_id in categories_by_id:
                        cat_info = categories_by_id[usali_category_id]
                        if using_tenant_categories:
                            tenant_usali_cat_id = usali_category_id
                        else:
                            usali_category_name = f"{cat_info['category']}: {cat_info['expense_name']}"
                    
                    ai_reasoning = f"Extracted via OCR+LLM. Totals match: {parse_result.totals_match}"
                    if usali_category_id:
                        ai_reasoning += f". USALI category ID: {usali_category_id}"
                    
                    line = InvoiceLineDTO(
                        invoice_id=invoice_id,
                        description=item.get("description") or "Unknown item",
                        quantity=item.get("quantity", Decimal("1")),
                        unit_price=item.get("price", Decimal("0")),
                        total_amount=item.get("total", Decimal("0")),
                        vat_rate=item.get("tax"),
                        referencia=item.get("reference"),
                        discount=item.get("discount"),
                        tenant_usali_category_id=tenant_usali_cat_id,
                        usali_category=usali_category_name,
                        ai_confidence=parse_result.confidence if not parse_result.totals_match else Decimal("0.95"),
                        ai_reasoning=ai_reasoning,
                    )
                    await uow.invoice_lines.add(line)
                
                logger.debug(f"[WORKER] Created {len(parse_result.items)} lines for invoice {invoice_id}")
            
            # Создаём событие
            event = InvoiceEventDTO(
                invoice_id=invoice_id,
                event_type=InvoiceEventTypeEnum.STATUS_CHANGED,
                user_id=None,  # System event
                description=f"Invoice processed by worker. Vendor: {parse_result.vendor}, Items: {len(parse_result.items)}",
                event_metadata={
                    "parsed_successfully": parse_result.success,
                    "totals_match": parse_result.totals_match,
                    "confidence": str(parse_result.confidence),
                    "items_count": len(parse_result.items),
                    "processor": "invoice-worker",
                },
            )
            await uow.invoice_events.add(event)
            
            await uow.commit()
            logger.info(f"[WORKER] Invoice {invoice_id} processed successfully (status=REVIEW)")
    
    async def _mark_invoice_error(self, invoice_id: int, error_message: str):
        """Mark invoice as having an error and increment retry counter."""
        uow = SqlAlchemyUoW()
        
        try:
            async with uow:
                invoice = await uow.invoices.get(invoice_id)
                if invoice:
                    # Increment processing attempts
                    current_attempts = getattr(invoice, 'processing_attempts', 0) or 0
                    invoice.processing_attempts = current_attempts + 1
                    
                    if invoice.processing_attempts >= MAX_PROCESSING_ATTEMPTS:
                        # Max retries reached - mark as FAILED
                        invoice.status = InvoiceStatusEnum.FAILED
                        invoice.ai_reasoning_summary = (
                            f"Automatic processing failed after {MAX_PROCESSING_ATTEMPTS} attempts. "
                            f"Please enter invoice data manually. "
                            f"Last error: {error_message[:300]}"
                        )
                        logger.warning(
                            f"[WORKER] Invoice {invoice_id} marked as FAILED after {MAX_PROCESSING_ATTEMPTS} attempts"
                        )
                        event_description = (
                            f"Automatic processing failed after {MAX_PROCESSING_ATTEMPTS} attempts. "
                            f"Manual input required."
                        )
                    else:
                        # Still have retries left - return to NEW for retry
                        invoice.status = InvoiceStatusEnum.NEW
                        invoice.ai_reasoning_summary = (
                            f"Processing attempt {invoice.processing_attempts}/{MAX_PROCESSING_ATTEMPTS} failed. "
                            f"Will retry automatically. Error: {error_message[:300]}"
                        )
                        logger.info(
                            f"[WORKER] Invoice {invoice_id} returned to NEW (attempt {invoice.processing_attempts}/{MAX_PROCESSING_ATTEMPTS}), will retry"
                        )
                        event_description = (
                            f"Processing attempt {invoice.processing_attempts}/{MAX_PROCESSING_ATTEMPTS} failed. Retrying..."
                        )
                    
                    await uow.invoices.update(invoice)
                    
                    event = InvoiceEventDTO(
                        invoice_id=invoice_id,
                        event_type=InvoiceEventTypeEnum.STATUS_CHANGED,
                        user_id=None,
                        description=event_description,
                        event_metadata={
                            "error": error_message,
                            "processor": "invoice-worker",
                            "attempt": invoice.processing_attempts,
                            "max_attempts": MAX_PROCESSING_ATTEMPTS,
                        },
                    )
                    await uow.invoice_events.add(event)
                    await uow.commit()
        except Exception as e:
            logger.error(f"[WORKER] Failed to mark invoice {invoice_id} as error: {e}")
    
    async def _get_tenant_correction_history(self, uow, tenant_id: int) -> str:
        """Get correction history for a tenant."""
        try:
            events = await uow.invoice_events.get_by_tenant_id(tenant_id, limit=100)
            
            corrections = []
            for event in events:
                if event.event_type == InvoiceEventTypeEnum.UPDATED and event.event_metadata:
                    changes = event.event_metadata.get("changes", {})
                    if changes:
                        corrections.append(f"- {event.description}")
            
            if corrections:
                return "Previous corrections:\n" + "\n".join(corrections[-20:])
            return ""
        except Exception as e:
            logger.debug(f"[WORKER] Failed to get correction history: {e}")
            return ""
    
    def _build_ai_reasoning_summary(self, parse_result: InvoiceParserResult) -> str:
        """Build AI reasoning summary from parse result."""
        if not parse_result.success:
            return f"Parsing failed: {parse_result.error}"
        
        summary_parts = []
        
        if parse_result.vendor:
            summary_parts.append(f"Vendor: {parse_result.vendor}")
        
        if parse_result.invoice_number:
            summary_parts.append(f"Invoice #: {parse_result.invoice_number}")
        
        summary_parts.append(f"Items extracted: {len(parse_result.items)}")
        
        if parse_result.totals_match:
            summary_parts.append("✓ Totals verified")
        else:
            summary_parts.append("⚠ Total mismatch - needs review")
        
        summary_parts.append(f"Confidence: {parse_result.confidence}")
        
        return " | ".join(summary_parts)


async def run_worker():
    """Entry point for running the worker."""
    from serving.logging_setup import get_logger
    logger = get_logger()
    
    worker = InvoiceWorker(
        poll_interval=int(settings.WORKER_POLL_INTERVAL or 5),
        batch_size=int(settings.WORKER_BATCH_SIZE or 10),
    )
    
    try:
        await worker.start()
    except KeyboardInterrupt:
        worker.stop()
        logger.info("[WORKER] Worker stopped by user")


if __name__ == "__main__":
    asyncio.run(run_worker())

