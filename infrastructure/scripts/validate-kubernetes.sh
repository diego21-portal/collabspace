
#!/usr/bin/env bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

CHART="$ROOT/infrastructure/kubernetes/charts/collabspace"
VALUES="$ROOT/infrastructure/kubernetes/environments/local.yaml"

WORK_DIR="$(mktemp -d)"
RENDERED="$WORK_DIR/rendered.yaml"
REPORT="$WORK_DIR/kubeconform-report.json"

trap 'rm -rf "$WORK_DIR"' EXIT

echo "=== Tool validation ==="

command -v helm
command -v kubeconform
command -v python3

echo "=== Helm lint ==="

helm lint "$CHART" --strict
helm lint "$CHART" --strict -f "$VALUES"

echo "=== Render manifests ==="

helm template collabspace "$CHART" \
  --namespace collabspace \
  -f "$VALUES" > "$RENDERED"

if [[ ! -s "$RENDERED" ]]; then
  echo "ERROR: Helm rendered an empty manifest."
  exit 1
fi

echo "=== Kubernetes schema validation ==="


VALIDATION_EXIT_CODE=0

kubeconform \
  -strict \
  -summary \
  -output json \
  -kubernetes-version 1.33.0 \
  -n 4 \
  "$RENDERED" > "$REPORT" \
  || VALIDATION_EXIT_CODE=$?

cat "$REPORT"

if [[ "$VALIDATION_EXIT_CODE" -ne 0 ]]; then
  echo "ERROR: Kubernetes schema validation failed."
  echo "Kubeconform exit code: $VALIDATION_EXIT_CODE"
  exit "$VALIDATION_EXIT_CODE"
fi


python3 - "$REPORT" <<'PY'
import json
import sys

with open(sys.argv[1], encoding="utf-8") as report:
    data = json.load(report)

summary = data["summary"]

valid = summary.get("valid", 0)
invalid = summary.get("invalid", 0)
errors = summary.get("errors", 0)
skipped = summary.get("skipped", 0)

if valid <= 0:
    raise SystemExit(
        "ERROR: No Kubernetes resources were validated."
    )

if invalid or errors or skipped:
    raise SystemExit(
        "ERROR: Kubernetes schema validation was incomplete."
    )

print(f"Successfully validated {valid} Kubernetes resources.")
PY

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

helm package "$CHART" \
  --destination "$WORK_DIR"

echo "All Kubernetes static checks passed."
