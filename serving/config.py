from dotenv import load_dotenv
from pydantic import ConfigDict, PostgresDsn
from pydantic_settings import BaseSettings

load_dotenv()


class Settings(BaseSettings):
	model_config = ConfigDict(extra="allow")
	ENV: str = "dev"
	SERVICE: str = "serving-layer"
	COMPONENT: str = "user"
	VERSION: str = "1.0.0"
	secret_key: str = "some_long_secret_key_123"
	algorithm: str = "HS256"
	access_token_expire_minutes: int = 1
	refresh_token_epxire_days: int = 5

	PG_DSN: PostgresDsn = PostgresDsn("postgres://user:pass@postgres:5432/database")

	# Server configuration
	HOST: str = "0.0.0.0"
	PORT: int = 8001

	# MinIO configuration
	MINIO_HOST: str = "minio"
	MINIO_PORT: int = 9000
	MINIO_ACCESS_KEY: str = "minio"
	MINIO_SECRET_KEY: str = "minio123"
	MINIO_SECURE: bool = False
	MINIO_BUCKET_NAME: str = "invoices"

	email_password: str = "}-;O4L2j1mV:Ho"
	email: str = "valmlssh@gmail.com"

	# Gemini API configuration
	GEMINI_API_KEY: str = "AIzaSyCrdi2Km7jiRqoPu7sWKLBMTTAFuHiuIjM"

	# Invoice Worker configuration
	WORKER_POLL_INTERVAL: int = 5  # seconds between polling for new invoices
	WORKER_BATCH_SIZE: int = 10    # max invoices to process per cycle

	# Email Worker configuration (for fetching invoices from email)
	EMAIL_WORKER_ENABLED: bool = True
	EMAIL_WORKER_POLL_INTERVAL: int = 60  # seconds between checking email
	EMAIL_IMAP_HOST: str = "imap.gmail.com"
	EMAIL_IMAP_PORT: int = 993
	EMAIL_INBOX_ADDRESS: str = "Invoices@myprofix.ai"
	EMAIL_INBOX_PASSWORD: str = "Invoices2026"
	EMAIL_DEFAULT_TENANT_ID: int = 2  # Default tenant for email invoices


settings = Settings()
