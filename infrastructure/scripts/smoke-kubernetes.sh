#!/usr/bin/env bash

set -Eeuo pipefail

NAMESPACE="${NAMESPACE:-collabspace}"
CONTEXT="${KUBE_CONTEXT:-kind-collabspace-cloud}"

k() {
  kubectl --context "$CONTEXT" -n "$NAMESPACE" "$@"
}

echo "=== Waiting for workloads ==="

k rollout status statefulset/postgres --timeout=300s
k rollout status deployment/api --timeout=300s
k rollout status deployment/web --timeout=300s
k rollout status deployment/gateway --timeout=300s

echo "=== Migration verification ==="

k exec deployment/api -- \
  node node_modules/prisma/build/index.js migrate status

echo "=== Persistent storage ==="

test "$(k get pvc database-postgres-0 \
  -o jsonpath='{.status.phase}')" = "Bound"

echo "=== Runtime security ==="

for deployment in api web gateway; do
  UID_VALUE="$(k exec "deployment/$deployment" -- id -u)"
  test "$UID_VALUE" != "0"
done

echo "=== Private services ==="

for service in api web gateway postgres; do
  test "$(k get service "$service" \
    -o jsonpath='{.spec.type}')" = "ClusterIP"
done

echo "=== HTTPS gateway ==="

k port-forward service/gateway 8443:8443 \
  --address 127.0.0.1 > /tmp/collabspace-port-forward.log 2>&1 &

PF_PID=$!

trap 'kill "$PF_PID" 2>/dev/null || true' EXIT

READY=false

for attempt in $(seq 1 60); do
  if curl -kfsS https://localhost:8443/api/health > /dev/null; then
    READY=true
    break
  fi

  sleep 2
done

test "$READY" = "true"

curl -kfsS https://localhost:8443/welcome > /dev/null

echo "=== Restricted operational endpoints ==="

for path in /docs /docs-json /api/health/metrics; do
  STATUS="$(curl -ksS -o /dev/null -w '%{http_code}' \
    "https://localhost:8443$path")"

  test "$STATUS" = "404"
done

echo "=== Application integration tests ==="

pnpm test:deploy

echo "All Kubernetes smoke tests passed."