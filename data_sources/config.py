import os

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

load_dotenv()


class Settings(BaseSettings):
	KAFKA_BOOTSTRAP_SERVER: str = "localhost:9092"
	KAFKA_TOPIC: str = "data-sources-scheduler"
	KAFKA_RESERVATIONS_TOPIC: str = "reservations"
	KAFKA_GROUP_ID: str = "data-sources-consumer-group"
	PMS_PUSH_BASED_TOPIC: str = "pms-push-based"
	SCHEMA_REGISTRY_URL: str = "http://localhost:8081"
	POSTGRESQL_URL: str = "postgresql+asyncpg://user:pass@postgres:5432/database"

	# PostgreSQL configuration
	POSTGRES_PORT: int = 5432
	POSTGRES_HOST: str = "postgres"
	POSTGRES_PASSWORD: str = "pass"
	POSTGRES_USER: str = "user"
	POSTGRES_DB: str = "database"
	PG_DSN_MIGRATE: str = "postgresql://user:pass@postgres:5432/database"
	PG_DSN: str = "postgresql+asyncpg://user:pass@postgres:5432/database"

	# Server configuration
	HOST: str = "0.0.0.0"
	PORT: int = 8082
	ENV: str = "dev"

	class Config:
		env_file = "dev.env"
		env_file_encoding = "utf-8"


settings = Settings()

# Отладочная информация
print("🔧 Загружена конфигурация:", flush=True)
print(f"   KAFKA_BOOTSTRAP_SERVER: {settings.KAFKA_BOOTSTRAP_SERVER}", flush=True)
print(f"   KAFKA_TOPIC: {settings.KAFKA_TOPIC}", flush=True)
print(f"   KAFKA_GROUP_ID: {settings.KAFKA_GROUP_ID}", flush=True)
print(f"   PMS_PUSH_BASED_TOPIC: {settings.PMS_PUSH_BASED_TOPIC}", flush=True)
print(f"   SCHEMA_REGISTRY_URL: {settings.SCHEMA_REGISTRY_URL}", flush=True)
print(f"   POSTGRES_HOST: {settings.POSTGRES_HOST}", flush=True)
print(f"   POSTGRES_PORT: {settings.POSTGRES_PORT}", flush=True)
print(f"   POSTGRES_DB: {settings.POSTGRES_DB}", flush=True)
print(f"   PG_DSN: {settings.PG_DSN}", flush=True)
print(f"   ENV: {settings.ENV}", flush=True)
print(f"   ENV_FILE: {os.getenv('ENV_FILE', 'не установлен')}", flush=True)
print(f"   PWD: {os.getcwd()}", flush=True)
