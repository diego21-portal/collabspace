#!/usr/bin/env bash

set -Eeuo pipefail

NAMESPACE="${NAMESPACE:-collabspace}"
CONTEXT="${KUBE_CONTEXT:-kind-collabspace-cloud}"

k() {
  kubectl --context "$CONTEXT" -n "$NAMESPACE" "$@"
}

cleanup() {
  k delete pod network-unauthorized \
    --ignore-not-found=true > /dev/null
}

trap cleanup EXIT

echo "=== Verify network policies ==="

k get networkpolicies

echo "=== Authorized connection ==="

k exec deployment/api -- node -e '
const net = require("node:net");
const socket = net.createConnection(5432, "postgres");

socket.setTimeout(5000);

socket.on("connect", () => {
  socket.destroy();
  process.exit(0);
});

socket.on("error", () => process.exit(1));
socket.on("timeout", () => process.exit(1));
'

echo "=== Unauthorized test pod ==="

k run network-unauthorized \
  --image=busybox:1.37 \
  --restart=Never \
  --command -- sleep 600

k wait --for=condition=Ready \
  pod/network-unauthorized \
  --timeout=120s

echo "=== DNS resolution ==="

k exec network-unauthorized -- nslookup postgres

echo "=== PostgreSQL isolation ==="

if k exec network-unauthorized -- nc -z -w 5 postgres 5432; then
  echo "ERROR: Unauthorized database access"
  exit 1
fi

echo "=== API isolation ==="

if k exec network-unauthorized -- nc -z -w 5 api 3001; then
  echo "ERROR: Unauthorized API access"
  exit 1
fi

echo "=== WebSocket isolation ==="

if k exec network-unauthorized -- nc -z -w 5 api 1235; then
  echo "ERROR: Unauthorized WebSocket access"
  exit 1
fi

echo "Network isolation checks passed."