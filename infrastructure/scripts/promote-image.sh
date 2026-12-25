#!/usr/bin/env bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
VALIDATOR="$ROOT/infrastructure/scripts/delivery.py"

IMAGE="ghcr.io/diego21-portal/collabspace"

VERSION="${1:?Cloud release version required}"
DIGEST="${2:?Immutable digest required}"
ENVIRONMENT="${3:?Environment required}"
MODE="${4:---dry-run}"

python3 "$VALIDATOR" version "$VERSION"
python3 "$VALIDATOR" digest "$DIGEST"

TARGET_TAG="$(
  python3 "$VALIDATOR" environment "$ENVIRONMENT"
)"

case "$MODE" in
  --dry-run|--apply) ;;
  *)
    echo "Unsupported mode: $MODE" >&2
    exit 1
    ;;
esac

SOURCE="$IMAGE@$DIGEST"
TARGET="$IMAGE:$TARGET_TAG"

echo "=== Delivery plan ==="
echo "Release:     $VERSION"
echo "Source:      $SOURCE"
echo "Target:      $TARGET"
echo "Environment: $ENVIRONMENT"
echo "Mode:        $MODE"

if [[ "$MODE" == "--dry-run" ]]; then
  echo "Dry run completed. No registry changes."
  exit 0
fi

resolve_digest() {
  docker buildx imagetools inspect "$1" |
    awk '$1 == "Digest:" && !found {
      print $2
      found=1
    }'
}

RELEASE_DIGEST="$(resolve_digest "$IMAGE:$VERSION")"

test "$RELEASE_DIGEST" = "$DIGEST"

if [[ "$ENVIRONMENT" == "production" ]]; then
  STAGING_DIGEST="$(resolve_digest "$IMAGE:cloud-staging")"
  test "$STAGING_DIGEST" = "$DIGEST"
fi

MANIFEST="$(mktemp)"
trap 'rm -f "$MANIFEST"' EXIT

docker buildx imagetools inspect \
  --raw "$SOURCE" > "$MANIFEST"

python3 "$VALIDATOR" manifest "$MANIFEST"

docker buildx imagetools create \
  --tag "$TARGET" \
  "$SOURCE"

ACTUAL_DIGEST="$(resolve_digest "$TARGET")"

test "$ACTUAL_DIGEST" = "$DIGEST"

echo "Promotion completed: $TARGET@$DIGEST"
