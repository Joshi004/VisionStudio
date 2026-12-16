# The Demo lab's backend (CL-001). Based on Vision AI STD's backend/Dockerfile, without FFmpeg.
FROM python:3.13-slim

COPY --from=ghcr.io/astral-sh/uv:0.12.23 /uv /usr/local/bin/uv

# Non-root user. /db (the database volume) and /data (the data folder on the Mac) are created
# here, owned by `app`, so the named volume Compose mounts over /db inherits this ownership on
# first start.
RUN groupadd --gid 10001 app \
    && useradd --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app \
    && mkdir -p /db /data \
    && chown app:app /db /data

WORKDIR /app

ENV UV_PYTHON_DOWNLOADS=never \
    PATH="/app/.venv/bin:${PATH}"

COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked --no-dev --no-install-project

COPY app ./app
COPY alembic.ini docker-entrypoint.sh ./

USER app

EXPOSE 8000

# Only "is the process up": a missing data folder marker must not make the container unhealthy,
# so the screens can still say what is wrong (GET /api/health says it).
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=30s --start-interval=2s \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health/live', timeout=5)"]

CMD ["sh", "docker-entrypoint.sh"]
