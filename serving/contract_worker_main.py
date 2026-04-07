#!/usr/bin/env python3
"""
Contract Worker Entry Point.

Runs the background worker that processes contracts with status NEW.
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

from serving.worker.contract_worker import ContractWorker
from serving.config import settings

logger = logging.getLogger(__name__)


def main():
    """Main entry point for the contract worker."""
    print("[WORKER] === Contract Worker Starting ===", flush=True)
    
    worker = ContractWorker(
        poll_interval=settings.WORKER_POLL_INTERVAL,
        batch_size=settings.WORKER_BATCH_SIZE,
    )
    
    # Handle graceful shutdown
    def signal_handler(signum, frame):
        logger.info("[WORKER] Received shutdown signal, stopping...")
        worker.stop()
        sys.exit(0)
    
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    logger.info(f"[WORKER] Starting contract worker...")
    logger.info(f"[WORKER] Poll interval: {settings.WORKER_POLL_INTERVAL}s")
    logger.info(f"[WORKER] Batch size: {settings.WORKER_BATCH_SIZE}")
    logger.info(f"[WORKER] Database: {settings.PG_DSN}")
    
    asyncio.run(worker.start())


if __name__ == "__main__":
    main()

