ARG NODE_IMAGE=docker.io/library/node:26-bookworm-slim

FROM ${NODE_IMAGE} AS base

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build

RUN npm install -g pnpm@10.28.2

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/collaboration/package.json apps/collaboration/package.json

RUN pnpm install --frozen-lockfile

COPY apps/api ./apps/api
COPY apps/web ./apps/web

ENV NEXT_PUBLIC_COLLABSPACE_PROXY=1
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @collabspace/api build \
    && pnpm --filter @collabspace/web build

FROM base AS runtime

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=build /app /app

# Package managers are not required by runtime services.
RUN rm -rf \
      /usr/local/lib/node_modules/npm \
      /usr/local/lib/node_modules/pnpm \
    && rm -f \
      /usr/local/bin/npm \
      /usr/local/bin/npx \
      /usr/local/bin/pnpm \
      /usr/local/bin/pnpx \
    && chown -R node:node /app/apps/web/.next

USER node

CMD ["node", "apps/api/dist/main.js"]
