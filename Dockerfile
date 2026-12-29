# estapath-frontend: the Next.js web app (Node 24 LTS, Q5), as Next.js's
# standalone Docker setup. Built by estapath-backend/docker-compose.yml.

ARG NODE_IMAGE=node:24-slim
ARG PROXY_IMAGE=caddy:2.11-alpine

FROM ${NODE_IMAGE} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
# The download cache stays on this computer: a dropped connection continues where it was.
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .
# NEXT_PUBLIC_ values are inlined into the bundle, so the API address is a
# build argument.
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN npm run build

# The proxy in front of the web server and the API (its settings are in
# estapath-backend/config/proxy). It holds the built files, compressed once
# here, and sends them itself: docker build --target proxy.
FROM builder AS compressed
RUN node scripts/precompress.mjs .next/static

FROM ${PROXY_IMAGE} AS proxy
COPY --from=compressed /app/.next/static /srv/_next/static

FROM ${NODE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
