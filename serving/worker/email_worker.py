"""
Email Worker - Background service for fetching invoices from email.

Periodically checks the email inbox for new messages with PDF attachments:
1. Connects to IMAP server
2. Fetches unread emails with PDF attachments
3. Uploads PDF to MinIO
4. Creates invoice record with status NEW
5. Deletes the processed email from inbox
"""

import asyncio
import email
import imaplib
import io
import logging
import re
from datetime import date
from decimal import Decimal
from email.header import decode_header
from typing import List, Optional, Tuple

# Import all models to ensure SQLAlchemy relationships are registered
import serving.models  # noqa: F401

from serving.config import settings
from serving.invoice.dto.schemas import (
    InvoiceDTO,
    InvoiceEventDTO,
    InvoiceEventTypeEnum,
    InvoiceFileDTO,
    InvoiceFileSourceEnum,
    InvoiceFileTypeEnum,
    InvoiceStatusEnum,
)
from serving.invoice.service_layer.uow import SqlAlchemyUoW
from serving.invoice.adapters.minio_client import MinioClient
from serving.tenant.service_layer.uow import SqlAlchemyUoW as TenantSqlAlchemyUoW

logger = logging.getLogger(__name__)


class EmailWorker:
    """Background worker for fetching invoices from email."""
    
    def __init__(
        self,
        poll_interval: int = 60,
        imap_host: str = "imap.gmail.com",
        imap_port: int = 993,
        email_address: str = "",
        email_password: str = "",
        default_tenant_id: int = 2,
    ):
        """
        Initialize the email worker.
        
        Args:
            poll_interval: Seconds between checking email
            imap_host: IMAP server hostname
            imap_port: IMAP server port
            email_address: Email address to check
            email_password: Email password
            default_tenant_id: Default tenant ID for imported invoices
        """
        self.poll_interval = poll_interval
        self.imap_host = imap_host
        self.imap_port = imap_port
        self.email_address = email_address
        self.email_password = email_password
        self.default_tenant_id = default_tenant_id
        self.minio_client = MinioClient()
        self._running = False
    
    async def start(self):
        """Start the worker loop."""
        self._running = True
        print(f"[EMAIL-WORKER] Starting email worker (poll_interval={self.poll_interval}s)", flush=True)
        print(f"[EMAIL-WORKER] Checking inbox: {self.email_address}", flush=True)
        logger.info(f"[EMAIL-WORKER] Starting email worker (poll_interval={self.poll_interval}s)")
        logger.info(f"[EMAIL-WORKER] Checking inbox: {self.email_address}")
        
        while self._running:
            try:
                processed = await self._check_and_process_emails()
                if processed > 0:
                    print(f"[EMAIL-WORKER] Processed {processed} email(s) with invoices", flush=True)
                    logger.info(f"[EMAIL-WORKER] Processed {processed} email(s) with invoices")
            except Exception as e:
                print(f"[EMAIL-WORKER] Error in processing cycle: {e}", flush=True)
                logger.error(f"[EMAIL-WORKER] Error in processing cycle: {e}", exc_info=True)
            
            await asyncio.sleep(self.poll_interval)
    
    def stop(self):
        """Stop the worker loop."""
        logger.info("[EMAIL-WORKER] Stopping email worker...")
        self._running = False
    
    async def _check_and_process_emails(self) -> int:
        """
        Check inbox and process emails with PDF attachments.
        
        Returns:
            Number of emails processed
        """
        processed_count = 0
        
        try:
            # Connect to IMAP server
            mail = imaplib.IMAP4_SSL(self.imap_host, self.imap_port)
            mail.login(self.email_address, self.email_password)
            mail.select("INBOX")
            
            logger.debug("[EMAIL-WORKER] Connected to IMAP server")
            
            # Search for unread emails
            status, messages = mail.search(None, "UNSEEN")
            if status != "OK":
                logger.warning("[EMAIL-WORKER] Failed to search for emails")
                mail.logout()
                return 0
            
            email_ids = messages[0].split()
            
            if not email_ids:
                logger.debug("[EMAIL-WORKER] No unread emails found")
                mail.logout()
                return 0
            
            logger.info(f"[EMAIL-WORKER] Found {len(email_ids)} unread email(s)")
            
            emails_to_delete = []
            
            for email_id in email_ids:
                try:
                    # Fetch the email
                    status, msg_data = mail.fetch(email_id, "(RFC822)")
                    if status != "OK":
                        continue
                    
                    raw_email = msg_data[0][1]
                    msg = email.message_from_bytes(raw_email)
                    
                    # Get email metadata
                    subject = self._decode_header(msg.get("Subject", ""))
                    from_addr = self._decode_header(msg.get("From", ""))
                    
                    logger.info(f"[EMAIL-WORKER] Processing email: '{subject}' from {from_addr}")
                    
                    # Extract PDF attachments
                    pdf_attachments = self._extract_pdf_attachments(msg)
                    
                    if not pdf_attachments:
                        logger.debug(f"[EMAIL-WORKER] No PDF attachments in email: {subject}")
                        # Mark as read even if no PDFs (to avoid reprocessing)
                        emails_to_delete.append(email_id)
                        continue
                    
                    logger.info(f"[EMAIL-WORKER] Found {len(pdf_attachments)} PDF attachment(s)")
                    
                    # Look up tenant by sender email
                    tenant_id = await self._get_tenant_by_sender_email(from_addr)
                    
                    if tenant_id is None:
                        # Unknown sender - skip this email (leave unread for manual review)
                        logger.warning(
                            f"[EMAIL-WORKER] Unknown sender: {from_addr}. "
                            f"Email '{subject}' will be left unread for manual review. "
                            f"Add this sender email to tenant mappings in Settings."
                        )
                        # Don't add to emails_to_delete - leave it unread
                        continue
                    
                    # Process each PDF attachment
                    for filename, file_bytes in pdf_attachments:
                        try:
                            await self._create_invoice_from_attachment(
                                filename=filename,
                                file_bytes=file_bytes,
                                email_subject=subject,
                                email_from=from_addr,
                                tenant_id=tenant_id,
                            )
                            processed_count += 1
                        except Exception as e:
                            logger.error(f"[EMAIL-WORKER] Failed to process attachment {filename}: {e}")
                    
                    # Mark email for deletion after successful processing
                    emails_to_delete.append(email_id)
                    
                except Exception as e:
                    logger.error(f"[EMAIL-WORKER] Failed to process email {email_id}: {e}")
            
            # Delete processed emails
            for email_id in emails_to_delete:
                try:
                    mail.store(email_id, "+FLAGS", "\\Deleted")
                    logger.debug(f"[EMAIL-WORKER] Marked email {email_id} for deletion")
                except Exception as e:
                    logger.error(f"[EMAIL-WORKER] Failed to delete email {email_id}: {e}")
            
            # Expunge deleted emails
            mail.expunge()
            logger.info(f"[EMAIL-WORKER] Deleted {len(emails_to_delete)} processed email(s)")
            
            mail.logout()
            
        except imaplib.IMAP4.error as e:
            logger.error(f"[EMAIL-WORKER] IMAP error: {e}")
        except Exception as e:
            logger.error(f"[EMAIL-WORKER] Unexpected error: {e}", exc_info=True)
        
        return processed_count
    
    async def _get_tenant_by_sender_email(self, sender_email: str) -> int | None:
        """
        Get tenant ID by sender email from mappings.
        
        Args:
            sender_email: Email address of the sender (may include name like "Name <email@domain.com>")
        
        Returns:
            tenant_id if mapping exists, None otherwise
        """
        # Extract email from format "Name <email@domain.com>"
        email = sender_email.strip()
        if "<" in email and ">" in email:
            email = email.split("<")[1].split(">")[0].strip()
        
        email = email.lower().strip()
        
        async with TenantSqlAlchemyUoW() as uow:
            mapping = await uow.email_mappings.get_by_sender_email(email)
            if mapping:
                logger.info(f"[EMAIL-WORKER] Found tenant mapping: {email} -> tenant {mapping.tenant_id}")
                return mapping.tenant_id
            
        logger.debug(f"[EMAIL-WORKER] No tenant mapping found for: {email}")
        return None

    def _decode_header(self, header_value: str) -> str:
        """Decode email header value."""
        if not header_value:
            return ""
        
        decoded_parts = decode_header(header_value)
        result = []
        
        for part, encoding in decoded_parts:
            if isinstance(part, bytes):
                try:
                    result.append(part.decode(encoding or "utf-8", errors="replace"))
                except:
                    result.append(part.decode("utf-8", errors="replace"))
            else:
                result.append(part)
        
        return " ".join(result)
    
    def _extract_pdf_attachments(self, msg: email.message.Message) -> List[Tuple[str, bytes]]:
        """
        Extract PDF attachments from email message.
        
        Returns:
            List of tuples (filename, file_bytes)
        """
        attachments = []
        
        for part in msg.walk():
            content_type = part.get_content_type()
            content_disposition = str(part.get("Content-Disposition", ""))
            
            # Check if this is a PDF attachment
            if "attachment" in content_disposition or content_type == "application/pdf":
                filename = part.get_filename()
                
                if filename:
                    filename = self._decode_header(filename)
                    
                    # Check if it's a PDF
                    if filename.lower().endswith(".pdf") or content_type == "application/pdf":
                        file_bytes = part.get_payload(decode=True)
                        
                        if file_bytes:
                            # Ensure filename ends with .pdf
                            if not filename.lower().endswith(".pdf"):
                                filename += ".pdf"
                            
                            attachments.append((filename, file_bytes))
                            logger.debug(f"[EMAIL-WORKER] Extracted PDF: {filename} ({len(file_bytes)} bytes)")
        
        return attachments
    
    async def _create_invoice_from_attachment(
        self,
        filename: str,
        file_bytes: bytes,
        email_subject: str,
        email_from: str,
        tenant_id: int,
    ) -> int:
        """
        Create an invoice from email attachment.
        
        Args:
            filename: Original filename of the attachment
            file_bytes: PDF file content
            email_subject: Email subject line
            email_from: Sender email address
            tenant_id: Tenant ID to assign the invoice to
        
        Returns:
            Created invoice ID
        """
        uow = SqlAlchemyUoW()
        
        async with uow:
            try:
                # Create invoice with status NEW
                invoice = InvoiceDTO(
                    supplier_name="Processing...",
                    invoice_date=date.today(),
                    total_amount=Decimal("0.00"),
                    status=InvoiceStatusEnum.NEW,
                    uploaded_by=None,  # System upload, no user
                    tenant_id=tenant_id,
                    classification_confidence=None,
                    ai_reasoning_summary=f"Imported from email: {email_subject}",
                )
                
                created_invoice = await uow.invoices.add(invoice)
                invoice_id = created_invoice.id
                
                if invoice_id is None:
                    raise ValueError("Failed to create invoice")
                
                logger.info(f"[EMAIL-WORKER] Created invoice {invoice_id} from email attachment")
                
                # Upload to MinIO
                file_stream = io.BytesIO(file_bytes)
                file_url = await self.minio_client.upload_file(
                    file_data=file_stream,
                    file_name=filename,
                    tenant_id=tenant_id,
                    content_type="application/pdf",
                )
                
                # Create API file URL
                api_file_url = f"/api/invoices/files/{file_url}"
                
                # Create invoice file record
                invoice_file = InvoiceFileDTO(
                    invoice_id=invoice_id,
                    file_url=api_file_url,
                    file_type=InvoiceFileTypeEnum.PDF,
                    source=InvoiceFileSourceEnum.EMAIL,
                    ocr_text=None,
                )
                
                await uow.invoice_files.add(invoice_file)
                
                # Create upload event
                event = InvoiceEventDTO(
                    invoice_id=invoice_id,
                    event_type=InvoiceEventTypeEnum.UPLOADED,
                    user_id=None,
                    description=f"Invoice imported from email. Subject: {email_subject[:100]}",
                    event_metadata={
                        "source": "email",
                        "email_from": email_from,
                        "email_subject": email_subject,
                        "original_filename": filename,
                        "file_url": file_url,
                    },
                )
                
                await uow.invoice_events.add(event)
                await uow.commit()
                
                logger.info(
                    f"[EMAIL-WORKER] Invoice {invoice_id} created successfully "
                    f"(file: {filename}, status=NEW)"
                )
                
                return invoice_id
                
            except Exception as e:
                logger.error(f"[EMAIL-WORKER] Failed to create invoice from {filename}: {e}")
                await uow.rollback()
                raise


async def run_email_worker():
    """Entry point for running the email worker."""
    from serving.logging_setup import get_logger
    logger = get_logger()
    
    worker = EmailWorker(
        poll_interval=settings.EMAIL_WORKER_POLL_INTERVAL,
        imap_host=settings.EMAIL_IMAP_HOST,
        imap_port=settings.EMAIL_IMAP_PORT,
        email_address=settings.EMAIL_INBOX_ADDRESS,
        email_password=settings.EMAIL_INBOX_PASSWORD,
        default_tenant_id=settings.EMAIL_DEFAULT_TENANT_ID,
    )
    
    try:
        await worker.start()
    except KeyboardInterrupt:
        worker.stop()
        logger.info("[EMAIL-WORKER] Worker stopped by user")


if __name__ == "__main__":
    asyncio.run(run_email_worker())

