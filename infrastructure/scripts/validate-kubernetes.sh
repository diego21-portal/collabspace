#!/usr/bin/env bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

CHART="$ROOT/infrastructure/kubernetes/charts/collabspace"
VALUES="$ROOT/infrastructure/kubernetes/environments/local.yaml"

RENDERED="$(mktemp)"
trap 'rm -f "$RENDERED"' EXIT

echo "=== Tool validation ==="

command -v helm
command -v kubeconform

echo "=== Helm lint ==="

helm lint "$CHART" --strict
helm lint "$CHART" --strict -f "$VALUES"

echo "=== Render manifests ==="

helm template collabspace "$CHART" \
  --namespace collabspace \
  -f "$VALUES" > "$RENDERED"

echo "=== Kubernetes schema validation ==="

kubeconform \
  -strict \
  -summary \
  -kubernetes-version 1.33.0 \
  "$RENDERED"

echo "=== Negative configuration tests ==="

expect_failure() {
  if "$@" > /dev/null 2>&1; then
    echo "ERROR: Command unexpectedly succeeded"
    exit 1
  fi
}

expect_failure helm template collabspace "$CHART" \
  --set image.digest=latest

expect_failure helm template collabspace "$CHART" \
  --set image.digest=sha256:invalid

expect_failure helm template collabspace "$CHART" \
  --set api.replicas=2

expect_failure helm template collabspace "$CHART" \
  --set api.replicas=0

expect_failure helm template collabspace "$CHART" \
  --set web.replicas=0

echo "=== Package Helm chart ==="

PACKAGE_DIR="$(mktemp -d)"

helm package "$CHART" \
  --destination "$PACKAGE_DIR"

rm -rf "$PACKAGE_DIR"

echo "All Kubernetes static checks passed."