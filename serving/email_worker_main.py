#!/usr/bin/env python3
"""
Email Worker Entry Point.

Runs the background worker that fetches invoices from email inbox.
"""

import asyncio
import logging
import signal
import sys

# Configure basic logging to stdout
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)

from serving.worker.email_worker import EmailWorker
from serving.config import settings

logger = logging.getLogger(__name__)


def main():
    """Main entry point for the email worker."""
    print("[EMAIL-WORKER] === Email Worker Starting ===", flush=True)
    
    if not settings.EMAIL_WORKER_ENABLED:
        print("[EMAIL-WORKER] Email worker is disabled. Set EMAIL_WORKER_ENABLED=true to enable.", flush=True)
        sys.exit(0)
    
    worker = EmailWorker(
        poll_interval=settings.EMAIL_WORKER_POLL_INTERVAL,
        imap_host=settings.EMAIL_IMAP_HOST,
        imap_port=settings.EMAIL_IMAP_PORT,
        email_address=settings.EMAIL_INBOX_ADDRESS,
        email_password=settings.EMAIL_INBOX_PASSWORD,
        default_tenant_id=settings.EMAIL_DEFAULT_TENANT_ID,
    )
    
    # Handle graceful shutdown
    def signal_handler(signum, frame):
        logger.info("[EMAIL-WORKER] Received shutdown signal, stopping...")
        worker.stop()
        sys.exit(0)
    
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    logger.info(f"[EMAIL-WORKER] Starting email worker...")
    logger.info(f"[EMAIL-WORKER] Poll interval: {settings.EMAIL_WORKER_POLL_INTERVAL}s")
    logger.info(f"[EMAIL-WORKER] IMAP server: {settings.EMAIL_IMAP_HOST}:{settings.EMAIL_IMAP_PORT}")
    logger.info(f"[EMAIL-WORKER] Email inbox: {settings.EMAIL_INBOX_ADDRESS}")
    logger.info(f"[EMAIL-WORKER] Default tenant ID: {settings.EMAIL_DEFAULT_TENANT_ID}")
    
    asyncio.run(worker.start())


if __name__ == "__main__":
    main()

