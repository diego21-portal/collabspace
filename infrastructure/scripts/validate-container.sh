#!/usr/bin/env bash

set -Eeuo pipefail

IMAGE="${1:?Container image is required}"
PLATFORM="${2:?Target platform is required}"

case "$PLATFORM" in
  linux/amd64)
    EXPECTED_ARCH="x64"
    ;;
  linux/arm64)
    EXPECTED_ARCH="arm64"
    ;;
  *)
    echo "Unsupported platform: $PLATFORM"
    exit 1
    ;;
esac

echo "=== Container architecture ==="

ACTUAL_ARCH="$(docker run --rm \
  --platform "$PLATFORM" \
  --entrypoint node \
  "$IMAGE" \
  -p 'process.arch')"

test "$ACTUAL_ARCH" = "$EXPECTED_ARCH"

echo "=== Non-root runtime ==="

USER_ID="$(docker run --rm \
  --platform "$PLATFORM" \
  --entrypoint id \
  "$IMAGE" -u)"

test "$USER_ID" != "0"

echo "=== Application artifacts ==="

docker run --rm \
  --platform "$PLATFORM" \
  --entrypoint sh \
  "$IMAGE" \
  -ec '
    test -f /app/apps/api/dist/main.js
    test -d /app/apps/web/.next
    node --version
    if command -v pnpm || command -v npm; then
      echo "Unexpected package manager in runtime"
      exit 1
    fi
    test -f /app/apps/api/node_modules/prisma/build/index.js
    test -f /app/apps/web/node_modules/next/dist/bin/next
    node /app/apps/api/node_modules/prisma/build/index.js --version
    node /app/apps/web/node_modules/next/dist/bin/next --version
    openssl version
  '

echo "Container validation passed: $PLATFORM"
