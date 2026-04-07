### Архитектура системы

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Data Sources  │───▶│  Kafka Cluster   │───▶│  MinIO Storage  │
│   (PMS Systems) │    │                  │    │   (Data Lake)   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌──────────────────┐
                       │ Schema Registry  │
                       │   (Avro Schemas) │
                       └──────────────────┘
```

### Основные компоненты:

1. **Data Source Layer** - слой интеграции с PMS системами
2. **Kafka Cluster** - брокер сообщений для асинхронной обработки
3. **Schema Registry** - реестр Avro схем для валидации данных
4. **MinIO** - объектное хранилище для данных
5. **Kafka Connect** - коннектор для записи данных в MinIO

## Запуск проекта

### Предварительные требования

- Docker и Docker Compose
- Python 3.12+
- Poetry (менеджер зависимостей)

### Быстрый запуск

```bash
# Установка зависимостей
poetry install

# Запуск инфраструктуры
make up

# Загрузка схем в Schema Registry
make load-schemas

# Запуск миграций базы данных
make migrate

# Запуск сервисов
make start-services
```

### Детальный запуск

1. **Запуск инфраструктуры:**
```bash
docker-compose -f docker/e-compose.yaml up -d
```

2. **Загрузка Avro схем:**
```bash
python cmds/load_schemas_into_avro.py
```

3. **Применение миграций:**
```bash
docker-compose -f docker/e-compose.yaml run --rm migration
```

4. **Запуск сервисов:**
```bash
# Kafka Consumer
poetry run python -m data_sources.entrypoints.messaging
```

### Доступные сервисы

- **Kafka UI**: http://localhost:8080
- **Schema Registry**: http://localhost:8081
- **MinIO Console**: http://localhost:9001 (admin/minio123)

## Добавление новых источников данных

### 1. Создание конфигурации источника данных

Добавьте новую запись в таблицу `data_source_configs`:

```sql
INSERT INTO data_source_configs (
    name, 
    host, 
    port, 
    auth_type, 
    endpoints
) VALUES (
    'new_pms_system',
    'api.newpms.com',
    443,
    'bearer',
    '{
        "auth": {
            "url": "auth/token",
            "method": "POST",
            "transform_params": {
                "client_id": "{client_id}",
                "client_secret": "{client_secret}"
            }
        },
        "reservations": {
            "url": "api/reservations",
            "method": "GET",
            "transform_params": {
                "hotel_id": "{hotel_id}",
                "date_from": "{date_from}",
                "date_to": "{date_to}"
            }
        }
    }'
);
```

### 2. Создание экземпляра источника данных

```sql
INSERT INTO data_sources (
    tenant_id,
    destination_tenant_id,
    data_source_config_id,
    credentials,
    is_active,
    timeout,
    retry_attempts,
    retry_delay
) VALUES (
    1,
    1,
    (SELECT id FROM data_source_configs WHERE name = 'new_pms_system'),
    '{"client_id": "your_client_id", "client_secret": "your_secret"}',
    true,
    30,
    3,
    5
);
```

### 3. Реализация специфичной логики (если необходимо)

Создайте новый класс в `data_sources/domains/`:

```python
from data_sources.domains.data_source_base import PushBasedDataSource

class NewPMSDataSource(PushBasedDataSource):
    async def get_reservations(self, hotel_id: str, date_from: str, date_to: str):
        return await self.push("reservations", 
                              hotel_id=hotel_id, 
                              date_from=date_from, 
                              date_to=date_to)
```

## Добавление новых типов авторизации

### 1. Расширение AuthType enum

В файле `data_sources/domains/auth_base.py`:

```python
class AuthType(Enum):
    BASIC = "basic"
    BEARER = "bearer"
    DIGEST = "digest"
    API_KEY = "api_key"
    CUSTOM = "custom"
    OAUTH2 = "oauth2"
    # Добавьте новый тип
    NEW_AUTH_TYPE = "new_auth_type"
```

### 2. Реализация метода аутентификации

```python
class Auth:
    async def authenticate(self, session: aiohttp.ClientSession) -> dict:
        if self.config.type == AuthType.NEW_AUTH_TYPE:
            return await self._new_auth_type_auth(session)
        # ... остальные типы

    async def _new_auth_type_auth(self, session: aiohttp.ClientSession) -> dict:
        # Реализация новой логики аутентификации
        async with session.request(
            url=f"{self.base_url}/{self.config.endpoint.url}",
            method=self.config.endpoint.method,
            params=transform_params(
                self.config.endpoint.transform_params,
                **self.config.credentials,
            ),
            headers={"Content-Type": "application/json"},
        ) as resp:
            # Обработка ответа и формирование заголовков
            return {
                "Content-Type": "application/json",
                "Authorization": f"Custom {resp.json().get('token')}",
            }
```

## Добавление новых Avro схем

### 1. Создание схемы

Создайте новый файл `.avsc` в соответствующей директории:

```json
{
  "namespace": "com.profix.data_sources",
  "type": "record",
  "name": "NewEvent",
  "fields": [
    {
      "name": "hotel_id",
      "type": "string"
    },
    {
      "name": "event_type",
      "type": "string"
    },
    {
      "name": "timestamp",
      "type": "long"
    },
    {
      "name": "data",
      "type": {
        "type": "record",
        "name": "EventData",
        "fields": [
          {"name": "field1", "type": "string"},
          {"name": "field2", "type": "int"}
        ]
      }
    }
  ]
}
```

### 2. Загрузка схемы в Schema Registry

```bash
make load-schemas
```

Или вручную:

```bash
curl -X POST -H "Content-Type: application/vnd.schemaregistry.v1+json" \
  --data @schemas/data-sources/new-event.avsc \
  http://localhost:8081/subjects/data-sources-new-event-value/versions
```

## Avro сериализация и десериализация

### Принцип работы

Система использует Confluent Schema Registry для управления Avro схемами:

1. **Сериализация**: данные + схема → байты с ID схемы
2. **Десериализация**: байты → данные с использованием схемы по ID

### Использование в коде

```python
from data_sources.domains.avro_serializer import avro_serializer

# Сериализация
data = {"hotel_id": "123", "event_type": "reservation"}
serialized_data, headers = avro_serializer.serialize_message(
    data, 
    "data-sources-scheduler-message-value"
)

# Десериализация
deserialized_data = avro_serializer.deserialize_message(
    serialized_data, 
    headers
)
```

### Структура сообщения

```
[Magic Byte (1)] + [Schema ID (4)] + [Avro Payload]
```

## Загрузка схем в Schema Registry

### Автоматическая загрузка

```bash
make load-schemas
```

### Ручная загрузка

```bash
python cmds/load_schemas_into_avro.py
```

### Проверка загруженных схем

```bash
# Список всех схем
curl http://localhost:8081/subjects

# Информация о конкретной схеме
curl http://localhost:8081/subjects/data-sources-scheduler-message-value/versions/latest
```

## Kafka Connect и MinIO

### Как работает запись в MinIO

1. **Kafka Connect S3 Sink** читает сообщения из Kafka топиков
2. **Avro конвертер** десериализует сообщения используя Schema Registry
3. **S3 Storage** записывает данные в MinIO в формате Avro
4. **Field Partitioner** организует данные по папкам

### Конфигурация S3 Sink

```json
{
  "name": "s3-sink-bronze",
  "config": {
    "connector.class": "io.confluent.connect.s3.S3SinkConnector",
    "tasks.max": "1",
    "topics": "reservations",
    "s3.bucket.name": "dl-medallion",
    "store.url": "http://minio:9000",
    "format.class": "io.confluent.connect.s3.format.avro.AvroFormat",
    "partitioner.class": "io.confluent.connect.storage.partitioner.FieldPartitioner",
    "partition.field.name": "hotel_id",
    "path.format": "hotel_id=${hotel_id}/data_source=${data_source}/entity=${entity}/date=${YYYY-MM-dd}"
  }
}
```

## Добавление новых топиков и сообщений

### 1. Создание нового топика

```bash
# Создание топика
kafka-topics --create --topic new-topic --bootstrap-server localhost:9092 --partitions 3 --replication-factor 1

# Или через Kafka UI: http://localhost:8080
```

### 2. Создание Avro схемы для топика

```json
{
  "namespace": "com.profix.data_sources",
  "type": "record",
  "name": "NewTopicEvent",
  "fields": [
    {"name": "hotel_id", "type": "string"},
    {"name": "data_source", "type": "string"},
    {"name": "entity", "type": "string"},
    {"name": "payload", "type": "bytes"}
  ]
}
```

### 3. Обновление конфигурации S3 Sink

```json
{
  "name": "s3-sink-bronze",
  "config": {
    "topics": "reservations,new-topic",
    "topics.dir": "bronze",
    "path.format": "hotel_id=${hotel_id}/data_source=${data_source}/entity=${entity}/date=${YYYY-MM-dd}"
  }
}
```

### 4. Отправка сообщений

```python
from data_sources.adapters.kafka_event_producer import KafkaEventProducer

producer = KafkaEventProducer()
await producer.publish_message(
    topic="new-topic",
    data={"hotel_id": "123", "data_source": "pms", "entity": "booking"},
    schema_name="data-sources-new-topic-event-value"
)
```

## Управление конфигурациями S3 Sink

### Добавление новой конфигурации

```bash
# Создание новой конфигурации
curl -X POST -H "Content-Type: application/json" \
  --data @docker/new-s3-sink-config.json \
  http://localhost:8083/connectors
```

### Обновление существующей конфигурации

```bash
# Обновление конфигурации
curl -X PUT -H "Content-Type: application/json" \
  --data @docker/updated-s3-sink-config.json \
  http://localhost:8083/connectors/s3-sink-bronze/config
```

### Удаление конфигурации

```bash
# Остановка коннектора
curl -X DELETE http://localhost:8083/connectors/s3-sink-bronze

# Или через Kafka UI: http://localhost:8080
```

### Проверка статуса коннекторов

```bash
# Список всех коннекторов
curl http://localhost:8083/connectors

# Статус конкретного коннектора
curl http://localhost:8083/connectors/s3-sink-bronze/status
```

## Мониторинг и отладка

### Логи Kafka Connect

```bash
docker-compose -f docker/dev-compose.yaml logs kafka-connect
```

### Проверка данных в MinIO

```bash
# Через MinIO Console: http://localhost:9001
# Или через mc CLI
mc alias set myminio http://localhost:9000 minio minio123
mc ls myminio/dl-medallion/bronze/
```

### Проверка сообщений в Kafka

```bash
# Через Kafka UI: http://localhost:8080
# Или через kafka-console-consumer
kafka-console-consumer --bootstrap-server localhost:9092 --topic reservations --from-beginning
```

## Структура проекта

```
profix/
├── alembic/                    # Миграции базы данных
├── cmds/                       # Команды для управления
├── data_sources/              # Основной код приложения
│   ├── adapters/              # Адаптеры для внешних систем
│   ├── domains/               # Бизнес-логика
│   ├── dto/                   # Data Transfer Objects
│   ├── entrypoints/           # Точки входа (REST, Kafka)
│   └── service_layer/         # Слой сервисов
├── docker/                    # Docker конфигурации
├── schemas/                   # Avro схемы
└── docs/                      # Документация
```

## Устранение неполадок

### Частые проблемы

1. **Schema Registry недоступен**
   ```bash
   docker-compose -f docker/dev-compose.yaml restart schema-registry
   ```

2. **Kafka Connect не подключается к MinIO**
   - Проверьте настройки в `s3-sink-bronze-config.json`
   - Убедитесь, что MinIO запущен

3. **Ошибки десериализации Avro**
   - Проверьте, что схема загружена в Schema Registry
   - Убедитесь в совместимости версий схем

4. **Проблемы с подключением к базе данных**
   ```bash
   docker-compose -f docker/dev-compose.yaml restart postgres
   make migrate
   ```

### Логи и отладка

```bash
# Просмотр логов всех сервисов
make logs

# Логи конкретного сервиса
make logs-service SERVICE=consumer

# Проверка здоровья сервисов
make health-check
```
