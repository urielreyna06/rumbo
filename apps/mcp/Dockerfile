FROM oven/bun:1.3-alpine
WORKDIR /app

COPY package.json bun.lock* tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY packages/scoring ./packages/scoring
COPY apps/mcp ./apps/mcp

RUN bun install --frozen-lockfile || bun install

USER bun
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/health || exit 1

CMD ["bun", "run", "apps/mcp/src/index.ts"]
