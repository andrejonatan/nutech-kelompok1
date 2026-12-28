# Placeholder Dockerfile — Referensi implementasi lengkap ada di ../aplikasi_target/docker/
FROM node:20.18-alpine3.20 AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:20.18-alpine3.20 AS production
RUN addgroup -g 10001 -S appgroup && adduser -u 10001 -S appuser -G appgroup
WORKDIR /app
COPY --from=builder --chown=10001:10001 /app/node_modules ./node_modules
COPY --chown=10001:10001 . .
USER 10001
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5000/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "src/server.js"]
