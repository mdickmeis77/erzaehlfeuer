# Erzählfeuer – Produktions-Image (Next.js "standalone" + PostgreSQL über DATABASE_URL)
# Beim Start werden zuerst die Datenbank-Migrationen eingespielt, dann startet der Server auf Port 3000.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Nur Laufzeit-Abhängigkeiten (für das Migrations-Skript; der Server bringt seine eigenen mit)
FROM node:24-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup -S app && adduser -S app -G app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
COPY scripts/migrate.mjs ./migrate.mjs

USER app
EXPOSE 3000
CMD ["sh", "-c", "node migrate.mjs && node server.js"]
