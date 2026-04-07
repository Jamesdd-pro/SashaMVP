"""
Contract Worker - Background service for parsing contracts.

Periodically fetches contracts with status NEW and processes them:
1. Downloads file from MinIO
2. Parses contract data using OCR + LLM
3. Updates contract with extracted data
4. Updates contract status to PENDING_FOR_APPROVAL
"""

import asyncio
import logging
from datetime import date
from decimal import Decimal

# Import all models to ensure SQLAlchemy relationships are registered
import serving.models  # noqa: F401

from serving.config import settings
from serving.contract.dto.schemas import (
    ContractDTO,
    ContractFileDTO,
    ContractStatusEnum,
    ContractBillingFrequencyEnum,
)
from serving.contract.service_layer.contract_parser import parse_contract, ContractParserResult
from serving.contract.service_layer.uow import SqlAlchemyUoW
from serving.invoice.adapters.minio_client import MinioClient

logger = logging.getLogger(__name__)


class ContractWorker:
    """Background worker for processing contracts."""
    
    def __init__(
        self,
        poll_interval: int = 5,
        batch_size: int = 10,
    ):
        """
        Initialize the worker.
        
        Args:
            poll_interval: Seconds between polling for new contracts
            batch_size: Maximum number of contracts to process per cycle
        """
        self.poll_interval = poll_interval
        self.batch_size = batch_size
        self.minio_client = MinioClient()
        self._running = False
        
    async def start(self):
        """Start the worker loop."""
        self._running = True
        print(f"[WORKER] Starting contract worker (poll_interval={self.poll_interval}s, batch_size={self.batch_size})", flush=True)
        logger.info(f"[WORKER] Starting contract worker (poll_interval={self.poll_interval}s, batch_size={self.batch_size})")
        
        while self._running:
            try:
                processed = await self._process_pending_contracts()
                if processed > 0:
                    print(f"[WORKER] Processed {processed} contract(s)", flush=True)
                    logger.info(f"[WORKER] Processed {processed} contract(s)")
            except Exception as e:
                print(f"[WORKER] Error in processing cycle: {e}", flush=True)
                logger.error(f"[WORKER] Error in processing cycle: {e}", exc_info=True)
            
            await asyncio.sleep(self.poll_interval)
    
    def stop(self):
        """Stop the worker loop."""
        logger.info("[WORKER] Stopping contract worker...")
        self._running = False
    
    async def _process_pending_contracts(self) -> int:
        """
        Fetch and process pending contracts.
        
        Returns:
            Number of contracts processed
        """
        uow = SqlAlchemyUoW()
        
        async with uow:
            # Получаем контракты со статусом PROCESSING
            pending_contracts = await uow.contracts.get_by_status(
                ContractStatusEnum.PROCESSING,
                limit=self.batch_size
            )
            
            if not pending_contracts:
                return 0
            
            logger.info(f"[WORKER] Found {len(pending_contracts)} pending contract(s)")
        
        processed_count = 0
        
        for contract in pending_contracts:
            try:
                await self._process_single_contract(contract)
                processed_count += 1
            except Exception as e:
                logger.error(f"[WORKER] Failed to process contract {contract.id}: {e}", exc_info=True)
                # Помечаем как ошибку, но продолжаем обработку других
                await self._mark_contract_error(contract.id, str(e))
        
        return processed_count
    
    async def _process_single_contract(self, contract: ContractDTO):
        """Process a single contract."""
        contract_id = contract.id
        tenant_id = contract.tenant_id
        
        logger.info(f"[WORKER] Processing contract {contract_id} for tenant {tenant_id}")
        
        uow = SqlAlchemyUoW()
        
        # 1. Получаем файл контракта
        async with uow:
            contract_files = await uow.contract_files.get_by_contract_id(contract_id)
            if not contract_files:
                raise ValueError(f"No files found for contract {contract_id}")
            
            contract_file = contract_files[0]
        
        # 2. Загружаем файл из MinIO
        file_url = contract_file.file_url
        # Убираем /api/contracts/files/ prefix
        minio_path = file_url.replace("/api/contracts/files/", "")
        
        logger.debug(f"[WORKER] Downloading file from MinIO: {minio_path}")
        file_bytes = await self.minio_client.download_file(minio_path)
        
        if not file_bytes:
            raise ValueError(f"Failed to download file from MinIO: {minio_path}")
        
        # 3. Определяем тип файла
        file_type_str = "pdf"
        if contract_file.file_type:
            # file_type может быть enum или строкой
            ft = contract_file.file_type
            file_type_str = (ft.value if hasattr(ft, 'value') else str(ft)).lower()
        
        # 4. Парсим контракт
        logger.info(f"[WORKER] Parsing contract {contract_id}")
        parse_result: ContractParserResult = parse_contract(
            file_bytes,
            file_type_str,
        )
        
        if parse_result.success:
            logger.info(
                f"[WORKER] Contract {contract_id} parsed: vendor={parse_result.vendor}, "
                f"amount={parse_result.amount}, start_date={parse_result.contract_start_date}"
            )
        else:
            logger.warning(f"[WORKER] Contract {contract_id} parsing failed: {parse_result.error}")
        
        # 5. Обновляем contract
        async with uow:
            # Get existing contract status before update
            old_status = contract.status
            
            # Обновляем contract с распарсенными данными
            contract.vendor = parse_result.vendor or "Unknown Vendor"
            contract.tax_id = parse_result.tax_id
            contract.amount = parse_result.amount or Decimal("0.00")
            contract.subscription_payment = parse_result.subscription_payment
            contract.additional_payments = parse_result.additional_payments
            contract.contract_term = parse_result.contract_term
            contract.department = parse_result.department
            contract.tax_rate = parse_result.tax_rate
            contract.tax_treatment = parse_result.tax_treatment
            contract.payment_terms = parse_result.payment_terms
            contract.contact_name = parse_result.contact_name
            contract.contact_email = parse_result.contact_email
            contract.vendor_address = parse_result.vendor_address
            contract.contract_start_date = parse_result.contract_start_date or date.today()
            contract.contract_end_date = parse_result.contract_end_date or date.today()
            
            # Parse billing frequency
            if parse_result.billing_frequency:
                try:
                    contract.billing_frequency = ContractBillingFrequencyEnum(parse_result.billing_frequency)
                except ValueError:
                    logger.warning(f"Invalid billing frequency: {parse_result.billing_frequency}, using MONTHLY")
                    contract.billing_frequency = ContractBillingFrequencyEnum.MONTHLY
            else:
                contract.billing_frequency = ContractBillingFrequencyEnum.MONTHLY
            
            # Set billing_interval_months for CUSTOM frequency
            contract.billing_interval_months = parse_result.billing_interval_months
            
            # Set classification confidence
            contract.classification_confidence = parse_result.confidence
            
            # Update status to PENDING_FOR_APPROVAL after successful parsing
            new_status = ContractStatusEnum.PENDING_FOR_APPROVAL
            contract.status = new_status
            
            # Create history entry for status change
            from serving.contract.dto.schemas import ContractHistoryDTO
            history_entry = ContractHistoryDTO(
                contract_id=contract_id,
                old_status=old_status,
                new_status=new_status,
                user_id=None,  # Worker has no user_id
                comment="Contract processed and parsed successfully",
            )
            await uow.contract_history.add(history_entry)
            
            await uow.contracts.update(contract)
            
            # Обновляем OCR текст в файле
            contract_file.ocr_text = parse_result.ocr_text
            await uow.contract_files.update(contract_file)
            
            await uow.commit()
            logger.info(f"[WORKER] Contract {contract_id} processed successfully (status=PENDING_FOR_APPROVAL)")
    
    async def _mark_contract_error(self, contract_id: int, error_message: str):
        """Mark contract as having an error."""
        uow = SqlAlchemyUoW()
        
        try:
            async with uow:
                contract = await uow.contracts.get(contract_id)
                if contract:
                    # Оставляем статус NEW для retry, или можно создать статус ERROR
                    # Для простоты оставляем NEW
                    logger.warning(f"[WORKER] Contract {contract_id} processing error: {error_message}")
                    await uow.commit()
        except Exception as e:
            logger.error(f"[WORKER] Failed to mark contract {contract_id} as error: {e}")


async def run_worker():
    """Entry point for running the worker."""
    from serving.logging_setup import get_logger
    logger = get_logger()
    
    worker = ContractWorker(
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

