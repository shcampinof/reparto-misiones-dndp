FROM node:24.11.0-bookworm-slim AS frontend-build

WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
ARG VITE_ENTRA_TENANT_ID
ARG VITE_ENTRA_CLIENT_ID
ARG VITE_ENTRA_API_SCOPE
ARG VITE_ENTRA_REDIRECT_URI
ENV VITE_API_BASE_URL=/api \
    VITE_ENTRA_TENANT_ID=$VITE_ENTRA_TENANT_ID \
    VITE_ENTRA_CLIENT_ID=$VITE_ENTRA_CLIENT_ID \
    VITE_ENTRA_API_SCOPE=$VITE_ENTRA_API_SCOPE \
    VITE_ENTRA_REDIRECT_URI=$VITE_ENTRA_REDIRECT_URI
RUN npm run build

FROM node:24.11.0-bookworm-slim AS backend-dependencies

WORKDIR /build/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:24.11.0-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=7860 \
    HOST=0.0.0.0 \
    DEMO_MODE=false \
    DEMO_RESET_ON_START=false \
    STORAGE_DRIVER=oracle \
    FILE_MAX_MB=10 \
    INTAKE_MAX_MB=30 \
    ITEM_FILES_MAX_MB=50 \
    JSON_MAX_MB=48 \
    BACKUP_DIRECTORY= \
    ENABLE_PROVISIONAL_RULES=true \
    STATIC_DIR=/app/public

WORKDIR /app
RUN mkdir -p /app/data && chown 1000:1000 /app/data
COPY --chown=1000:1000 backend/package.json ./backend/package.json
COPY --chown=1000:1000 backend/src ./backend/src
COPY --chown=1000:1000 --from=backend-dependencies /build/backend/node_modules ./backend/node_modules
COPY --chown=1000:1000 --from=frontend-build /build/frontend/dist ./public
COPY --chown=1000:1000 deploy/healthcheck.cjs ./healthcheck.cjs

USER 1000:1000
EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node healthcheck.cjs

CMD ["node", "backend/src/server.js"]
