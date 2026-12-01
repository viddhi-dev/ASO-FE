# syntax=docker/dockerfile:1
# Next.js frontend. Stages: deps -> dev (next dev on 3100) | build -> prod (standalone server).

FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1
# libc6-compat: prebuilt native binaries (e.g. SWC, sharp) expect glibc symbols.
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app
# Bake the pnpm version pinned in package.json ("packageManager") into the image, so the
# dev container and the build stage never download pnpm at run time.
COPY package.json ./
RUN corepack install

# ---- deps: install from the lockfile only (cached unless manifests change)
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

# ---- dev: hot-reload dev server (compose bind-mounts the source over /app)
FROM base AS dev
ENV NODE_ENV=development \
    NEXT_WATCH_POLL_MS=1000
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3100
CMD ["pnpm", "dev", "--hostname", "0.0.0.0"]

# ---- build: production bundle (standalone output)
FROM base AS build
# Rewrites and NEXT_PUBLIC_* values are baked in at build time.
# NEXT_PUBLIC_SITE_URL has no default: canonical URLs, sitemap and robots.txt must never point at localhost.
#   docker build --target prod --build-arg NEXT_PUBLIC_SITE_URL=https://example.com ./frontend
ARG API_INTERNAL_URL=http://api:8000
ARG NEXT_PUBLIC_SITE_URL
RUN test -n "$NEXT_PUBLIC_SITE_URL" || (echo 'NEXT_PUBLIC_SITE_URL build arg is required' >&2 && exit 1)
ENV API_INTERNAL_URL=$API_INTERNAL_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# ---- prod: minimal runtime, non-root
FROM node:24-alpine AS prod
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3100 \
    HOSTNAME=0.0.0.0
WORKDIR /app
# Server code stays root-owned (read-only for "node"); only the runtime cache is writable.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
RUN mkdir -p .next/cache && chown node:node .next/cache
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:3100/ || exit 1
CMD ["node", "server.js"]
