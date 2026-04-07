FROM python:3.13-bookworm as builder

# Фиксируем версию poetry
RUN pip install poetry==1.8.5

ENV POETRY_NO_INTERACTION=1 \
    POETRY_VIRTUALENVS_IN_PROJECT=1 \
    POETRY_VIRTUALENVS_CREATE=1 \
    POETRY_CACHE_DIR=/tmp/poetry_cache

WORKDIR /app

COPY pyproject.toml poetry.lock ./

# Без readme poetry будет жаловаться
RUN touch README.md
RUN apt-get update && apt-get install -y libpq-dev
RUN --mount=type=cache,target=$POETRY_CACHE_DIR poetry install --no-root

# ------------------------------------------------------------
FROM python:3.13-slim-bookworm as runtime

# Устанавливаем системные зависимости для OCR и PDF обработки
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-por \
    poppler-utils \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    && rm -rf /var/lib/apt/lists/*

ENV VIRTUAL_ENV=/app/.venv \
    PATH="/app/.venv/bin:$PATH"

COPY --from=builder ${VIRTUAL_ENV} ${VIRTUAL_ENV}

WORKDIR /app

COPY cmds ./cmds
RUN chmod +x ./cmds/*

COPY migration ./migration
COPY alembic.ini ./alembic.ini

COPY serving ./serving

COPY schemas ./schemas

COPY data_ms.xlsx ./data_ms.xlsx

# Копируем .env файлы если они существуют (контекст сборки в корне проекта)
COPY docker/dev.env* docker/prod.env* ./

ENV PYTHONPATH="${PYTHONPATH}:/app"
