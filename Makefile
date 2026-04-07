# Makefile для управления проектом

.PHONY: help install up down logs migrate load-schemas start-services stop-services clean health-check logs-service restart-service sl-up-worker sl-down-worker sl-logs-worker sl-restart-worker sl-up-contract-worker sl-down-contract-worker sl-logs-contract-worker sl-restart-contract-worker sl-up-all sl-down-all

# Переменные
DOCKER_COMPOSE_FILE = docker/e-compose.yaml
DOCKER_COMPOSE_FILE_SL = docker/sl-compose.yaml
SCHEMA_REGISTRY_URL = http://localhost:8081
KAFKA_UI_URL = http://localhost:8080
MINIO_URL = http://localhost:9001

# Цвета для вывода
GREEN = \033[0;32m
YELLOW = \033[1;33m
RED = \033[0;31m
NC = \033[0m # No Color

help: ## Показать справку по командам
	@echo "$(YELLOW)Доступные команды:$(NC)"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2}'
	@echo ""
	@echo "$(YELLOW)Доступные сервисы:$(NC)"
	@echo "  Kafka UI: $(KAFKA_UI_URL)"
	@echo "  Schema Registry: $(SCHEMA_REGISTRY_URL)"
	@echo "  MinIO Console: $(MINIO_URL) (minio/minio123)"

install: ## Установить зависимости Python
	@echo "$(GREEN)Установка зависимостей...$(NC)"
	poetry install
	@echo "$(GREEN)Зависимости установлены$(NC)"

up: ## Запустить инфраструктуру (Docker)
	@echo "$(GREEN)Запуск инфраструктуры...$(NC)"
	docker-compose -f $(DOCKER_COMPOSE_FILE) up -d
	@echo "$(GREEN)Инфраструктура запущена$(NC)"
	@echo "$(YELLOW)Ожидание готовности сервисов...$(NC)"
	@echo "$(YELLOW)Schema Registry: $(SCHEMA_REGISTRY_URL)$(NC)"
	@echo "$(YELLOW)Kafka UI: $(KAFKA_UI_URL)$(NC)"
	@echo "$(YELLOW)MinIO: $(MINIO_URL)$(NC)"

down: ## Остановить инфраструктуру
	@echo "$(YELLOW)Остановка инфраструктуры...$(NC)"
	docker-compose -f $(DOCKER_COMPOSE_FILE) down
	@echo "$(GREEN)Инфраструктура остановлена$(NC)"

restart: ## Перезапустить инфраструктуру
	@echo "$(YELLOW)Перезапуск инфраструктуры...$(NC)"
	$(MAKE) down
	$(MAKE) up

migrate: ## Применить миграции базы данных
	@echo "$(GREEN)Применение миграций...$(NC)"
	docker-compose -f $(DOCKER_COMPOSE_FILE) run --rm migration
	@echo "$(GREEN)Миграции применены$(NC)"

load-schemas: ## Загрузить Avro схемы в Schema Registry
	@echo "$(GREEN)Загрузка схем в Schema Registry...$(NC)"
	poetry run python cmds/load_schemas_into_avro.py
	@echo "$(GREEN)Схемы загружены$(NC)"

setup: ## Полная настройка проекта (установка + запуск + миграции + схемы)
	@echo "$(GREEN)Полная настройка проекта...$(NC)"
	$(MAKE) install
	$(MAKE) up
	@echo "$(YELLOW)Ожидание готовности Schema Registry...$(NC)"
	@sleep 30
	$(MAKE) load-schemas
	$(MAKE) migrate
	@echo "$(GREEN)Проект настроен и готов к работе!$(NC)"

run-consumer: ## Запустить сервисы приложения
	@echo "$(GREEN)Запуск consumer...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE) up -d consumer

run-scheduler: ## Запустить сервисы приложения
	@echo "$(GREEN)Запуск scheduler...$(NC)"
	poetry run python data_sources/entrypoints/messaging/scheduler_producer.py

setup-s3-sink: ## Настроить S3 Sink коннектор
	@echo "$(GREEN)Настройка S3 Sink коннектора...$(NC)"
	@curl -X POST -H "Content-Type: application/json" \
		--data @docker/s3-sink-bronze-config.json \
		http://localhost:8083/connectors || \
		echo "$(YELLOW)Коннектор уже существует или Kafka Connect недоступен$(NC)"

check-connectors: ## Проверить статус Kafka Connect коннекторов
	@echo "$(GREEN)Статус коннекторов:$(NC)"
	@curl -s http://localhost:8083/connectors | jq  || echo "$(RED)Kafka Connect недоступен$(NC)"

# Команды для работы с MinIO
minio-setup: ## Настройка MinIO (создание bucket)
	@echo "$(GREEN)Настройка MinIO...$(NC)"
	@docker exec minio mc alias set myminio http://localhost:9000 minio minio123 || true
	@docker exec minio mc mb local/dl-medallion || true
	@echo "$(GREEN)MinIO настроен$(NC)"

minio-ls: ## Просмотр содержимого MinIO
	@echo "$(GREEN)Содержимое MinIO:$(NC)"
	@docker exec minio mc ls --recursive local/dl-medallion/ || echo "$(RED)Ошибка доступа к MinIO$(NC)"

# MVP SERVING LAYER
sl-up-infra:
	@echo "$(GREEN)Запуск инфраструктуры serving layer...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) up postgres minio -d
	@echo "$(GREEN)Serving layer инфраструктура запущена$(NC)"

sl-down-infra:
	@echo "$(YELLOW)Остановка serving layer инфраструктуры...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) down postgres
	@echo "$(GREEN)Serving layer инфраструктура остановлена$(NC)"

sl-up-user:
	@echo "$(GREEN)Запуск user сервиса...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) up serving-user --build
	@echo "$(GREEN)User сервис запущен$(NC)"

sl-down-user:
	@echo "$(YELLOW)Остановка user сервиса...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) down serving-user
	@echo "$(GREEN)User сервис остановлен$(NC)"

sl-up-worker: ## Запустить invoice-worker (парсинг инвойсов в фоне)
	@echo "$(GREEN)Запуск invoice-worker...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) up invoice-worker --build
	@echo "$(GREEN)Invoice worker запущен$(NC)"

sl-down-worker: ## Остановить invoice-worker
	@echo "$(YELLOW)Остановка invoice-worker...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) down invoice-worker
	@echo "$(GREEN)Invoice worker остановлен$(NC)"

sl-logs-worker: ## Логи invoice-worker
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) logs -f invoice-worker

sl-restart-worker: ## Перезапустить invoice-worker
	@echo "$(YELLOW)Перезапуск invoice-worker...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) restart invoice-worker
	@echo "$(GREEN)Invoice worker перезапущен$(NC)"

sl-up-contract-worker: ## Запустить contract-worker (парсинг контрактов в фоне)
	@echo "$(GREEN)Запуск contract-worker...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) up contract-worker --build
	@echo "$(GREEN)Contract worker запущен$(NC)"

sl-down-contract-worker: ## Остановить contract-worker
	@echo "$(YELLOW)Остановка contract-worker...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) down contract-worker
	@echo "$(GREEN)Contract worker остановлен$(NC)"

sl-logs-contract-worker: ## Логи contract-worker
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) logs -f contract-worker

sl-restart-contract-worker: ## Перезапустить contract-worker
	@echo "$(YELLOW)Перезапуск contract-worker...$(NC)"
	$(MAKE) sl-down-contract-worker
	$(MAKE) sl-up-contract-worker
	@echo "$(GREEN)Contract worker перезапущен$(NC)"

sl-up-all: ## Запустить всё (infra + user + worker)
	@echo "$(GREEN)Запуск всех сервисов serving layer...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) up --build -d
	@echo "$(GREEN)Все сервисы запущены$(NC)"

sl-down-all: ## Остановить всё
	@echo "$(YELLOW)Остановка всех сервисов serving layer...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_SL) down
	@echo "$(GREEN)Все сервисы остановлены$(NC)"

# ============================================
# PRODUCTION COMMANDS
# ============================================
DOCKER_COMPOSE_FILE_PROD = docker/prod-compose.yaml

prod-build: ## Собрать production образы
	@echo "$(GREEN)Сборка production образов...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) build
	@echo "$(GREEN)Production образы собраны$(NC)"

prod-up: ## Запустить production окружение
	@echo "$(GREEN)Запуск production окружения...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) up -d
	@echo "$(GREEN)Production окружение запущено$(NC)"
	@echo "$(YELLOW)Frontend: http://localhost:3000$(NC)"
	@echo "$(YELLOW)API: http://localhost:8001$(NC)"

prod-down: ## Остановить production окружение
	@echo "$(YELLOW)Остановка production окружения...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) down
	@echo "$(GREEN)Production окружение остановлено$(NC)"

prod-logs: ## Логи production сервисов
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) logs -f

prod-logs-api: ## Логи API сервиса
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) logs -f serving-api

prod-logs-worker: ## Логи invoice-worker сервиса
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) logs -f invoice-worker

prod-logs-email-worker: ## Логи email-worker сервиса
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) logs -f email-worker

prod-restart-email-worker: ## Перезапустить email-worker
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) restart email-worker

prod-logs-frontend: ## Логи frontend сервиса
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) logs -f frontend

prod-restart: ## Перезапустить production окружение
	@echo "$(YELLOW)Перезапуск production окружения...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) restart
	@echo "$(GREEN)Production окружение перезапущено$(NC)"

prod-migrate: ## Применить миграции на production БД
	@echo "$(GREEN)Применение миграций на production...$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) exec serving-api alembic upgrade head
	@echo "$(GREEN)Миграции применены$(NC)"

prod-status: ## Статус production сервисов
	@echo "$(GREEN)Статус production сервисов:$(NC)"
	docker compose -f $(DOCKER_COMPOSE_FILE_PROD) ps

# ============================================
# DEPLOYMENT (SCP)
# ============================================
DEPLOY_HOST = 164.92.211.154
DEPLOY_USER = root
DEPLOY_PATH = /opt/profix
SSH_KEY = ~/.ssh/own_id_rsa

# Файлы и папки для деплоя (без node_modules, venv, кэшей)
DEPLOY_FILES = \
	serving \
	migration \
	schemas \
	cmds \
	docker/prod-compose.yaml \
	docker/prod.env \
	docker/sl.Dockerfile \
	docker/worker.Dockerfile \
	docker/frontend.Dockerfile \
	web/profix \
	alembic.ini \
	pyproject.toml \
	poetry.lock \
	data_ms.xlsx \
	Makefile

deploy-init: ## Создать директорию на сервере
	@echo "$(GREEN)Создание директории на сервере...$(NC)"
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "mkdir -p $(DEPLOY_PATH)/docker $(DEPLOY_PATH)/web"
	@echo "$(GREEN)Директория создана$(NC)"

deploy-sync: ## Залить проект на сервер через rsync (быстрее для обновлений)
	@echo "$(GREEN)Синхронизация проекта на сервер...$(NC)"
	rsync -avz --progress \
		--exclude='node_modules' \
		--exclude='.next' \
		--exclude='__pycache__' \
		--exclude='.venv' \
		--exclude='venv' \
		--exclude='.git' \
		--exclude='.mypy_cache' \
		--exclude='.ruff_cache' \
		--exclude='.pytest_cache' \
		--exclude='*.pyc' \
		--exclude='docker/minio-data' \
		--exclude='docker/data' \
		-e "ssh -i $(SSH_KEY)" \
		./ $(DEPLOY_USER)@$(DEPLOY_HOST):$(DEPLOY_PATH)/
	@echo "$(GREEN)Проект синхронизирован$(NC)"

deploy-scp: ## Залить проект на сервер через scp (архивом)
	@echo "$(GREEN)Создание архива проекта...$(NC)"
	tar --exclude='node_modules' \
		--exclude='.next' \
		--exclude='__pycache__' \
		--exclude='.venv' \
		--exclude='venv' \
		--exclude='.git' \
		--exclude='.mypy_cache' \
		--exclude='.ruff_cache' \
		--exclude='.pytest_cache' \
		--exclude='*.pyc' \
		--exclude='docker/minio-data' \
		--exclude='docker/data' \
		-czf /tmp/profix-deploy.tar.gz .
	@echo "$(GREEN)Загрузка архива на сервер...$(NC)"
	scp -i $(SSH_KEY) /tmp/profix-deploy.tar.gz $(DEPLOY_USER)@$(DEPLOY_HOST):/tmp/
	@echo "$(GREEN)Распаковка на сервере...$(NC)"
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "\
		mkdir -p $(DEPLOY_PATH) && \
		cd $(DEPLOY_PATH) && \
		tar -xzf /tmp/profix-deploy.tar.gz && \
		rm /tmp/profix-deploy.tar.gz"
	rm /tmp/profix-deploy.tar.gz
	@echo "$(GREEN)Проект загружен на сервер$(NC)"

deploy-build: ## Собрать образы на сервере
	@echo "$(GREEN)Сборка образов на сервере...$(NC)"
	ssh -i $(SSH_KEY) -o ServerAliveInterval=60 -o ServerAliveCountMax=10 $(DEPLOY_USER)@$(DEPLOY_HOST) "cd $(DEPLOY_PATH) && docker compose -f docker/prod-compose.yaml build"
	@echo "$(GREEN)Образы собраны$(NC)"

deploy-start: ## Запустить приложение на сервере
	@echo "$(GREEN)Запуск приложения на сервере...$(NC)"
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "cd $(DEPLOY_PATH) && docker compose -f docker/prod-compose.yaml up -d"
	@echo "$(GREEN)Приложение запущено$(NC)"
	@echo "$(YELLOW)Frontend: http://$(DEPLOY_HOST):3000$(NC)"
	@echo "$(YELLOW)API: http://$(DEPLOY_HOST):8001$(NC)"

deploy-stop: ## Остановить приложение на сервере
	@echo "$(YELLOW)Остановка приложения на сервере...$(NC)"
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "cd $(DEPLOY_PATH) && docker compose -f docker/prod-compose.yaml down"
	@echo "$(GREEN)Приложение остановлено$(NC)"

deploy-logs: ## Логи с сервера
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "cd $(DEPLOY_PATH) && docker compose -f docker/prod-compose.yaml logs -f"

deploy-status: ## Статус на сервере
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "cd $(DEPLOY_PATH) && docker compose -f docker/prod-compose.yaml ps"

deploy-migrate: ## Применить миграции на сервере
	@echo "$(GREEN)Применение миграций на сервере...$(NC)"
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "cd $(DEPLOY_PATH) && docker compose -f docker/prod-compose.yaml exec serving-api alembic upgrade head"
	@echo "$(GREEN)Миграции применены$(NC)"

deploy-ssh: ## Подключиться к серверу по SSH
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST)

deploy-full: ## Полный деплой (sync + build + migrate + start)
	@echo "$(GREEN)Полный деплой на сервер...$(NC)"
	$(MAKE) deploy-init
	$(MAKE) deploy-sync
	$(MAKE) deploy-build
	$(MAKE) deploy-start
	$(MAKE) deploy-migrate
	@echo "$(GREEN)Деплой завершён!$(NC)"
	@echo "$(YELLOW)Frontend: http://$(DEPLOY_HOST):3000$(NC)"
	@echo "$(YELLOW)API: http://$(DEPLOY_HOST):8001$(NC)"

deploy-now: ## Быстрый деплой одной командой (всё через SSH)
	@echo "$(GREEN)=== БЫСТРЫЙ ДЕПЛОЙ ===$(NC)"
	@echo "1. Синхронизация файлов..."
	rsync -avz --progress \
		--exclude='node_modules' \
		--exclude='.next' \
		--exclude='__pycache__' \
		--exclude='.venv' \
		--exclude='venv' \
		--exclude='.git' \
		--exclude='.mypy_cache' \
		--exclude='.ruff_cache' \
		--exclude='.pytest_cache' \
		--exclude='*.pyc' \
		--exclude='docker/minio-data' \
		--exclude='docker/data' \
		-e "ssh -i $(SSH_KEY)" \
		./ $(DEPLOY_USER)@$(DEPLOY_HOST):$(DEPLOY_PATH)/
	@echo "2. Сборка и запуск на сервере..."
	ssh -i $(SSH_KEY) $(DEPLOY_USER)@$(DEPLOY_HOST) "\
		cd $(DEPLOY_PATH) && \
		docker compose -f docker/prod-compose.yaml down && \
		docker compose -f docker/prod-compose.yaml build --no-cache && \
		docker compose -f docker/prod-compose.yaml up -d && \
		sleep 10 && \
		docker compose -f docker/prod-compose.yaml exec -T serving-api alembic upgrade head && \
		docker compose -f docker/prod-compose.yaml ps"
	@echo "$(GREEN)=== ДЕПЛОЙ ЗАВЕРШЁН ===$(NC)"

# ============================================
# INGRESS (Nginx + SSL)
# ============================================
INGRESS_HOST = 134.122.50.133
INGRESS_USER = root

# Укажи свой домен и email для SSL
DOMAIN ?= your-domain.com
SSL_EMAIL ?= admin@your-domain.com

ingress-ssh: ## Подключиться к Ingress серверу
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST)

ingress-install: ## Установить Nginx и Certbot на Ingress
	@echo "$(GREEN)Установка Nginx и Certbot на Ingress...$(NC)"
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "\
		apt update && apt upgrade -y && \
		apt install -y nginx certbot python3-certbot-nginx && \
		mkdir -p /var/www/certbot && \
		systemctl enable nginx && \
		systemctl start nginx"
	@echo "$(GREEN)Nginx установлен$(NC)"

ingress-copy-script: ## Скопировать скрипт настройки на Ingress
	@echo "$(GREEN)Копирование скрипта настройки...$(NC)"
	scp -i $(SSH_KEY) scripts/setup-ingress.sh $(INGRESS_USER)@$(INGRESS_HOST):/tmp/
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "chmod +x /tmp/setup-ingress.sh"
	@echo "$(GREEN)Скрипт скопирован$(NC)"

ingress-setup: ## Полная настройка Ingress (требует DOMAIN и SSL_EMAIL)
	@echo "$(GREEN)Настройка Ingress для домена: $(DOMAIN)$(NC)"
	@if [ "$(DOMAIN)" = "your-domain.com" ]; then \
		echo "$(RED)Ошибка: укажи домен! make ingress-setup DOMAIN=profix.example.com SSL_EMAIL=admin@example.com$(NC)"; \
		exit 1; \
	fi
	$(MAKE) ingress-copy-script
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "/tmp/setup-ingress.sh $(DOMAIN) $(SSL_EMAIL)"
	@echo "$(GREEN)Ingress настроен!$(NC)"
	@echo "$(YELLOW)Сайт доступен: https://$(DOMAIN)$(NC)"
	@echo "$(YELLOW)API: https://$(DOMAIN)/api/$(NC)"

ingress-config-update: ## Обновить конфигурацию Nginx (без SSL)
	@echo "$(GREEN)Обновление конфигурации Nginx...$(NC)"
	scp -i $(SSH_KEY) docker/nginx/nginx.conf $(INGRESS_USER)@$(INGRESS_HOST):/etc/nginx/sites-available/profix
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "\
		sed -i 's/YOUR_DOMAIN/$(DOMAIN)/g' /etc/nginx/sites-available/profix && \
		nginx -t && \
		systemctl reload nginx"
	@echo "$(GREEN)Конфигурация обновлена$(NC)"

ingress-status: ## Статус Nginx на Ingress
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "systemctl status nginx --no-pager"

ingress-logs: ## Логи Nginx
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "tail -f /var/log/nginx/access.log /var/log/nginx/error.log"

ingress-restart: ## Перезапустить Nginx
	@echo "$(YELLOW)Перезапуск Nginx...$(NC)"
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "nginx -t && systemctl restart nginx"
	@echo "$(GREEN)Nginx перезапущен$(NC)"

ingress-ssl-renew: ## Обновить SSL сертификаты
	@echo "$(GREEN)Обновление SSL сертификатов...$(NC)"
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "certbot renew --dry-run"
	@echo "$(GREEN)Сертификаты проверены$(NC)"

ingress-firewall: ## Настроить firewall на Ingress
	@echo "$(GREEN)Настройка firewall...$(NC)"
	ssh -i $(SSH_KEY) $(INGRESS_USER)@$(INGRESS_HOST) "\
		ufw allow 'Nginx Full' && \
		ufw allow OpenSSH && \
		ufw --force enable && \
		ufw status"
	@echo "$(GREEN)Firewall настроен$(NC)"

# ============================================
# DATABASE SERVER (PostgreSQL + MinIO)
# ============================================
DB_HOST = 134.209.84.21
DB_USER = root

db-ssh: ## Подключиться к серверу базы данных
	ssh -i $(SSH_KEY) $(DB_USER)@$(DB_HOST)

db-psql: ## Подключиться к PostgreSQL консоли
	ssh -i $(SSH_KEY) $(DB_USER)@$(DB_HOST) "sudo -u postgres psql -d profix"

db-create-readonly-user: ## Создать read-only пользователя для БД
	@echo "$(GREEN)Создание read-only пользователя...$(NC)"
	ssh -i $(SSH_KEY) $(DB_USER)@$(DB_HOST) 'sudo -u postgres psql -d profix -c "\
		CREATE USER readonly_user WITH PASSWORD '\''ReadOnly2024!@#'\'';\
		GRANT CONNECT ON DATABASE profix TO readonly_user;\
		GRANT USAGE ON SCHEMA public TO readonly_user;\
		GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;\
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly_user;"'
	@echo "$(GREEN)Пользователь readonly_user создан!$(NC)"
	@echo "$(YELLOW)Данные для подключения:$(NC)"
	@echo "  Host: $(DB_HOST)"
	@echo "  Port: 5432"
	@echo "  Database: profix"
	@echo "  Username: readonly_user"
	@echo "  Password: ReadOnly2024!@#"
