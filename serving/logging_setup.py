from loguru import logger
import sys
import json
import traceback
import os


ENV = os.getenv("ENV", "none")
SERVICE = os.getenv("APP_SERVICE", "none")
COMPONENT = os.getenv("APP_COMPONENT", "none")
VERSION = os.getenv("APP_VERSION", "1.0.0")


def sink(message):
		rec = message.record

		log_record = {
				"time": rec["time"].isoformat(),
				"level": rec["level"].name,
				"message": rec["message"],

				# стандартные поля
				"env": rec["extra"].get("env", ENV),
				"service": rec["extra"].get("service", SERVICE),
				"component": rec["extra"].get("component", COMPONENT),
				"version": rec["extra"].get("version", VERSION),

				# traceability
				"correlation_id": rec["extra"].get("correlation_id"),
				"request_id": rec["extra"].get("request_id"),
				"user_id": rec["extra"].get("user_id"),
				"tenant_id": rec["extra"].get("tenant_id"),
		}

		if rec["exception"]:
				exception = rec["exception"]
				log_record.update({
						"error_type": exception.type.__name__,
						"error_message": str(exception.value),
						"error_traceback": "".join(
								traceback.format_exception(exception.type, exception.value, exception.traceback)
						),
				})
		#sys.stdout.write(log_record)
		sys.stdout.write(json.dumps(log_record, ensure_ascii=False, default=str) + "\n")


logger.remove()
logger.add(
		sink,
		level="DEBUG",
		enqueue=True,
		backtrace=False,
		diagnose=False,
)

# Базовый контекст
logger = logger.bind(
		env=ENV,
		service=SERVICE,
		component=COMPONENT,
		version=VERSION,
)


def get_logger():
		return logger
