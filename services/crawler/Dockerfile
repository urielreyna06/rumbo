FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Non-root user (RNF-09); uid/gid match docker-compose.yml `user: "10001:10001"`.
RUN groupadd --gid 10001 app && useradd --uid 10001 --gid 10001 --no-create-home app

COPY pyproject.toml ./
COPY app ./app
RUN pip install --upgrade pip && pip install ".[jobspy]"

USER 10001:10001

# Internal port; MCP reaches the crawler at http://crawler:8000 (docker-compose.yml).
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
