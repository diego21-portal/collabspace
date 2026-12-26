#!/usr/bin/env bash

set -Eeuo pipefail

NAMESPACE="${NAMESPACE:-collabspace}"
CONTEXT="${KUBE_CONTEXT:-kind-collabspace-cloud}"

k() {
  kubectl --context "$CONTEXT" -n "$NAMESPACE" "$@"
}

echo "=== API recovery ==="

k rollout restart deployment/api
k rollout status deployment/api --timeout=300s

echo "=== Web recovery ==="

k rollout restart deployment/web
k rollout status deployment/web --timeout=300s

echo "=== Database persistence ==="

MARKER="$(openssl rand -hex 16)"

k exec postgres-0 -- \
  psql -v ON_ERROR_STOP=1 -U collabspace -d collabspace \
  -c "CREATE TABLE IF NOT EXISTS cloud_recovery_probe (value text PRIMARY KEY);"

k exec postgres-0 -- \
  psql -v ON_ERROR_STOP=1 -U collabspace -d collabspace \
  -c "INSERT INTO cloud_recovery_probe VALUES ('$MARKER');"

PVC_BEFORE="$(k get pvc database-postgres-0 \
  -o jsonpath='{.metadata.uid}')"

k delete pod postgres-0 --wait=true

k rollout status statefulset/postgres --timeout=300s

k wait --for=condition=Ready \
  pod/postgres-0 --timeout=300s

PVC_AFTER="$(k get pvc database-postgres-0 \
  -o jsonpath='{.metadata.uid}')"

test "$PVC_BEFORE" = "$PVC_AFTER"

RESULT="$(k exec postgres-0 -- \
  psql -v ON_ERROR_STOP=1 -U collabspace -d collabspace \
  -Atc "SELECT value FROM cloud_recovery_probe WHERE value='$MARKER';")"

test "$RESULT" = "$MARKER"

k exec postgres-0 -- \
  psql -v ON_ERROR_STOP=1 -U collabspace -d collabspace \
  -c "DELETE FROM cloud_recovery_probe WHERE value='$MARKER';"

echo "=== API recovery after database restart ==="

k rollout restart deployment/api
k rollout status deployment/api --timeout=300s

echo "Recovery and persistence checks passed."