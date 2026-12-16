# Stage 1: Build static SPA with Bun
FROM oven/bun:1.3-alpine AS builder
WORKDIR /app

# Workspace install so apps/web can resolve @rumbo/shared (same pattern as apps/api)
COPY package.json bun.lock* tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN bun install --frozen-lockfile || bun install --no-save

WORKDIR /app/apps/web
ARG VITE_AUTH_ENABLED=false
ARG VITE_CLERK_PUBLISHABLE_KEY=
ENV VITE_AUTH_ENABLED=$VITE_AUTH_ENABLED
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY
RUN bun run build

# Stage 2: Serve with non-root Nginx
FROM nginx:1.27-alpine AS runtime

RUN apk add --no-cache libcap \
  && setcap 'cap_net_bind_service=+ep' /usr/sbin/nginx \
  && apk del libcap \
  && addgroup -g 10001 -S rumbo \
  && adduser -u 10001 -S rumbo -G rumbo \
  && mkdir -p /var/cache/nginx /var/log/nginx /usr/share/nginx/html \
  && chown -R 10001:10001 /var/cache/nginx /var/log/nginx /etc/nginx /usr/share/nginx/html

COPY apps/web/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=10001:10001 /app/apps/web/dist /usr/share/nginx/html

USER 10001:10001
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
