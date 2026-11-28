# Multi-stage production build for Node.js / Express Core Backend
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci --no-audit

COPY src/ ./src/
RUN npm run build

# Production Runtime
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5000

# Security: Non-root user
USER node

COPY --chown=node:node package*.json ./
RUN npm ci --only=production --no-audit

COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node src/database/migrations ./dist/database/migrations
COPY --chown=node:node src/database/seeds ./dist/database/seeds

EXPOSE 5000

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5000/health || exit 1

CMD ["node", "dist/index.js"]
