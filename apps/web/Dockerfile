# Stage 1: Build static SPA with Bun
FROM oven/bun:1.3-alpine AS builder
WORKDIR /app

COPY package.json ./
RUN bun install --no-save

COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src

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

COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=10001:10001 /app/dist /usr/share/nginx/html

USER 10001:10001
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
