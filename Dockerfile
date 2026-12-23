# ---------- Stage 1: Build React (Vite) Frontend ----------
FROM node:20-alpine AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --include=dev --legacy-peer-deps
COPY client/ ./
RUN npm run build

# ---------- Stage 2: Production Express Server ----------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5001
ENV USE_EMBEDDED_MONGODB=false
ENV MONGOMS_DISABLE_POSTINSTALL=1

# Install server production dependencies only
COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

# Copy backend source and built frontend assets
COPY server/src ./server/src
COPY --from=client-builder /app/client/dist ./client/dist

EXPOSE 5001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/server.js"]
