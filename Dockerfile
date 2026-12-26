# Multi-stage Dockerfile for Elixir API (@elixir/server)
# Designed for low-RAM VPS (256 MiB container limit, Node 24 old-space 128 MiB)

FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/contracts/package.json shared/contracts/tsconfig.json ./shared/contracts/
COPY shared/domain/package.json shared/domain/tsconfig.json ./shared/domain/
COPY server/package.json server/tsconfig.json ./server/

RUN npm ci --workspace=@elixir/contracts --workspace=@elixir/domain --workspace=@elixir/server --include-workspace-root

COPY shared/contracts/src ./shared/contracts/src
COPY shared/domain/src ./shared/domain/src
COPY server/db ./server/db
COPY server/src ./server/src

RUN npm run build --workspace=@elixir/contracts && \
    npm run build --workspace=@elixir/domain && \
    npm run build --workspace=@elixir/server

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=128"

RUN addgroup -S elixir && adduser -S elixir -G elixir

COPY package.json package-lock.json ./
COPY shared/contracts/package.json ./shared/contracts/
COPY shared/domain/package.json ./shared/domain/
COPY server/package.json ./server/

RUN npm ci --omit=dev --workspace=@elixir/contracts --workspace=@elixir/domain --workspace=@elixir/server --include-workspace-root

COPY --from=builder /app/shared/contracts/src ./shared/contracts/src
COPY --from=builder /app/shared/domain/src ./shared/domain/src
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/db/migrations ./server/db/migrations

USER elixir
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8787/health/ready || exit 1

CMD ["node", "server/dist/src/index.js"]
