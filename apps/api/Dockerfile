FROM oven/bun:1.3.11 AS build
WORKDIR /app
COPY package.json bun.lock* tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN bun install --frozen-lockfile || bun install --no-save

FROM oven/bun:1.3.11
WORKDIR /app
COPY --from=build /app /app
RUN mkdir -p /app/uploads && chown -R 10001:10001 /app
USER 10001:10001
EXPOSE 3000
CMD ["bun", "apps/api/src/index.ts"]
