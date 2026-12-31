#!/usr/bin/env bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

cd "$ROOT"

echo "=== DevSecOps tool validation ==="

for TOOL in helm opa conftest; do
    command -v "$TOOL" >/dev/null
done

echo "=== Policy unit tests ==="

opa test \
    infrastructure/security/policies \
    infrastructure/security/tests \
    --verbose

echo "=== Render Kubernetes manifests ==="

TMP_DIR="$(mktemp -d)"

trap 'rm -rf "$TMP_DIR"' EXIT

helm template collabspace \
    infrastructure/kubernetes/charts/collabspace \
    --namespace collabspace \
    -f infrastructure/kubernetes/environments/local.yaml \
    > "$TMP_DIR/manifests.yaml"

test -s "$TMP_DIR/manifests.yaml"

echo "=== Kubernetes security policies ==="

conftest test "$TMP_DIR/manifests.yaml" \
    --policy infrastructure/security/policies

echo "=== DevSecOps policy validation passed ==="