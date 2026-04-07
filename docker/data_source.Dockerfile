FROM python:3.12-bookworm as builder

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
RUN --mount=type=cache,target=$POETRY_CACHE_DIR poetry install --no-root && rm -rf $POETRY_CACHE_DIR

FROM python:3.12-slim-bookworm as runtime

ENV VIRTUAL_ENV=/app/.venv \
    PATH="/app/.venv/bin:$PATH"

COPY --from=builder ${VIRTUAL_ENV} ${VIRTUAL_ENV}

WORKDIR /app

COPY cmds ./cmds
RUN chmod +x ./cmds/*

COPY alembic ./alembic
COPY alembic.ini ./alembic.ini

COPY data_sources ./data_sources

COPY schemas ./schemas

# Копируем .env файл если он существует (контекст сборки в корне проекта)
COPY docker/dev.env* ./

ENV PYTHONPATH="${PYTHONPATH}:/app"
