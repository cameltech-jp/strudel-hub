ARG REPO=public.ecr.aws/docker/library
ARG BUILDPLATFORM=linux/amd64

# UV stage - get uv binary for the correct platform
FROM --platform=$BUILDPLATFORM ghcr.io/astral-sh/uv:latest AS uv

# Web build stage - build React SPA
FROM --platform=$BUILDPLATFORM ${REPO}/node:22-slim AS web-builder

WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# Builder stage - install dependencies
FROM --platform=$BUILDPLATFORM ${REPO}/python:3.12-slim AS builder

# Install uv
COPY --from=uv /uv /uvx /bin/

WORKDIR /app

# Copy dependency files
COPY server/pyproject.toml server/uv.lock ./

# Install dependencies using uv (creates .venv in /app)
RUN uv sync --frozen --no-dev --no-install-project

# Final stage
FROM --platform=$BUILDPLATFORM ${REPO}/python:3.12-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

# Install runtime dependencies (curl for health check)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install uv
COPY --from=uv /uv /uvx /bin/

# Create non-root user for security
RUN groupadd --gid 1000 appgroup && \
    useradd --uid 1000 --gid 1000 --create-home appuser

WORKDIR /app

# Copy the virtual environment from builder stage
COPY --from=builder /app/.venv /app/.venv

# Copy dependency files (needed for uv run)
COPY server/pyproject.toml server/uv.lock ./

# Copy application code
COPY server/strudel_hub/ ./strudel_hub/

# Copy built React SPA into static directory
COPY --from=web-builder /web/dist ./strudel_hub/static/

# Copy Alembic migration files
COPY server/alembic.ini ./
COPY server/alembic/ ./alembic/

# Change ownership to non-root user
RUN chown -R appuser:appgroup /app

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# Run the server
CMD ["uv", "run", "strudel-hub"]
