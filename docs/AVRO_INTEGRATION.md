# Avro Schema Registry Интеграция

## Обзор

В проекте интегрирован Avro Schema Registry для обеспечения совместимости схем данных между различными микросервисами. Схемы хранятся в отдельных `.avsc` файлах для лучшей организации и переиспользования.

## Архитектура

### Сервисы

1. **Schema Registry** - Confluent Schema Registry на порту 8081
2. **Kafka UI** - Обновлен для работы со Schema Registry
3. **Consumer** - Валидирует и сериализует сообщения через Avro
4. **Схемы** - Хранятся в директории `schemas/` в формате `.avsc`

### Структура схем

```
schemas/
├── README.md                    # Документация по схемам
├── common/                      # Общие схемы
│   ├── base.avsc               # Базовая схема сообщений
│   └── status.avsc             # Статусы операций
├── data-sources/                # Схемы для data-sources сервиса
│   ├── scheduler-message.avsc   # Входящие сообщения от scheduler
│   ├── pms-result.avsc         # Результаты для PMS
│   └── error-message.avsc      # Сообщения об ошибках
└── pms/                        # Схемы для PMS сервиса
    └── data-request.avsc       # Запросы данных
```

## Схемы

### BaseMessage (общая базовая схема)
```json
{
  "type": "record",
  "name": "BaseMessage",
  "namespace": "com.profix.common",
  "fields": [
    {"name": "message_id", "type": "string"},
    {"name": "timestamp", "type": "long"},
    {"name": "correlation_id", "type": ["null", "string"]},
    {"name": "source_service", "type": "string"},
    {"name": "version", "type": "string"}
  ]
}
```

### SchedulerMessage (входящие сообщения)
```json
{
  "type": "record",
  "name": "SchedulerMessage",
  "namespace": "com.profix.data_sources",
  "fields": [
    {"name": "base", "type": "com.profix.common.BaseMessage"},
    {"name": "hotel_id", "type": "string"},
    {"name": "event_type", "type": "string"},
    {"name": "params", "type": {"type": "map", "values": "string"}},
    {"name": "priority", "type": {"type": "enum", "name": "Priority", "symbols": ["low", "normal", "high", "urgent"]}},
    {"name": "retry_count", "type": "int"}
  ]
}
```

### PmsPushResult (успешные результаты)
```json
{
  "type": "record",
  "name": "PmsPushResult",
  "namespace": "com.profix.data_sources",
  "fields": [
    {"name": "base", "type": "com.profix.common.BaseMessage"},
    {"name": "hotel_id", "type": "string"},
    {"name": "event_type", "type": "string"},
    {"name": "status", "type": "com.profix.common.OperationStatus"},
    {"name": "result", "type": ["null", "string"]},
    {"name": "processing_time_ms", "type": "long"},
    {"name": "data_source_type", "type": "string"}
  ]
}
```

### ErrorMessage (ошибки)
```json
{
  "type": "record",
  "name": "ErrorMessage",
  "namespace": "com.profix.data_sources",
  "fields": [
    {"name": "base", "type": "com.profix.common.BaseMessage"},
    {"name": "hotel_id", "type": "string"},
    {"name": "event_type", "type": "string"},
    {"name": "error_code", "type": "string"},
    {"name": "error_message", "type": "string"},
    {"name": "error_details", "type": ["null", "string"]},
    {"name": "stack_trace", "type": ["null", "string"]},
    {"name": "retryable", "type": "boolean"}
  ]
}
```

## Использование

### В Python
```python
from data_sources.domains.avro_serializer import avro_serializer

# Валидируем JSON сообщение
validated_data = avro_serializer.validate_incoming_message(json_message)

# Сериализуем результат
avro_data = avro_serializer.serialize_pms_result(result_data)
```

### В Java
```java
Schema schema = new Schema.Parser().parse(
    new File("schemas/data-sources/scheduler-message.avsc")
);
```

## Запуск

### 1. Установка зависимостей
```bash
chmod +x cmds/install_avro_deps.sh
./cmds/install_avro_deps.sh
```

### 2. Запуск сервисов
```bash
docker-compose -f docker/dev-compose.yaml up -d
```

### 3. Загрузка схем в Schema Registry
```bash
chmod +x cmds/load_schemas_to_registry.sh
./cmds/load_schemas_to_registry.sh
```

### 4. Проверка
- Schema Registry: http://localhost:8081
- Kafka UI: http://localhost:8080

## Мониторинг

### Логи Consumer
```bash
docker-compose -f docker/dev-compose.yaml logs consumer
```

### Статус Schema Registry
```bash
curl http://localhost:8081/subjects
```

### Проверка здоровья схем
```bash
# Отправить сообщение в топик schema-registry-health
echo '{"test": "health"}' | kafka-console-producer --topic schema-registry-health --bootstrap-server localhost:29092
```

## Преимущества

1. **Валидация данных** - Гарантия корректности входящих сообщений
2. **Совместимость** - Обратная совместимость при изменении схем
3. **Производительность** - Бинарная сериализация быстрее JSON
4. **Мониторинг** - Централизованное управление схемами
5. **Безопасность** - Защита от некорректных данных
6. **Переиспользование** - Схемы можно использовать в разных сервисах
7. **Версионирование** - Централизованное управление версиями схем

## Troubleshooting

### Ошибка валидации
```
❌ Ошибка валидации входящего сообщения: [описание ошибки]
```

**Решение:** Проверить соответствие данных схеме

### Ошибка сериализации
```
❌ Ошибка при сериализации: [описание ошибки]
```

**Решение:** Проверить корректность данных и схемы

### Schema Registry недоступен
```
❌ Не удается подключиться к Schema Registry
```

**Решение:** Проверить статус контейнера schema-registry

### Схема не найдена
```
❌ Схема не найдена: [путь к файлу]
```

**Решение:** Убедиться, что файлы схем находятся в правильных директориях
