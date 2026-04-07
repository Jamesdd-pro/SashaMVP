# Avro Schemas

Эта директория содержит Avro схемы для всех микросервисов.

## Структура

```
schemas/
├── README.md                    # Этот файл
├── common/                      # Общие схемы
│   ├── base.avsc               # Базовая схема
│   └── status.avsc             # Статусы операций
├── data-sources/                # Схемы для data-sources сервиса
│   ├── scheduler-message.avsc   # Входящие сообщения от scheduler
│   ├── pms-result.avsc         # Результаты для PMS
│   └── error-message.avsc      # Сообщения об ошибках
└── pms/                        # Схемы для PMS сервиса
    └── data-request.avsc       # Запросы данных
```

## Формат файлов

Все схемы должны:
- Иметь расширение `.avsc`
- Следовать JSON Schema формату Avro
- Использовать namespace `com.profix.{service_name}`
- Иметь описательные имена полей

## Версионирование

При изменении схем:
1. Создать новую версию схемы
2. Обновить документацию
3. Уведомить команду о breaking changes
4. Обновить тесты

## Использование

### В Python
```python
import json
from fastavro import parse_schema

with open('schemas/data-sources/scheduler-message.avsc', 'r') as f:
    schema = parse_schema(json.load(f))
```

### В Java
```java
Schema schema = new Schema.Parser().parse(
    new File("schemas/data-sources/scheduler-message.avsc")
);
```

### В Schema Registry
```bash
curl -X POST -H "Content-Type: application/vnd.schemaregistry.v1+json" \
  --data @schemas/data-sources/scheduler-message.avsc \
  http://localhost:8081/subjects/data-sources-scheduler-message/versions
```
