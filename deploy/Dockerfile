# Keep the validated Node and pnpm versions; use Debian with OpenSSL for Prisma.
FROM public.ecr.aws/docker/library/node:26-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@10.28.2
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/collaboration/package.json apps/collaboration/package.json
RUN pnpm install --frozen-lockfile
COPY apps ./apps
ENV NEXT_PUBLIC_COLLABSPACE_PROXY=1 NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @collabspace/api build && pnpm --filter @collabspace/web build

# Retain the pinned dependency tree and Prisma CLI for the migration job.
# No real secrets, local DB files, or anonymous collaboration server are run.
FROM build AS runtime
RUN chown -R node:node /app/apps/web/.next
USER node
ENV NODE_ENV=production
CMD ["node", "apps/api/dist/main.js"]
