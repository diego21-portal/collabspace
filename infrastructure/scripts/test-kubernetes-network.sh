
#!/usr/bin/env bash

set -Eeuo pipefail

NAMESPACE="${NAMESPACE:-collabspace}"
CONTEXT="${KUBE_CONTEXT:-kind-collabspace-cloud}"
CLUSTER_DOMAIN="${CLUSTER_DOMAIN:-cluster.local}"

POSTGRES_HOST="postgres.${NAMESPACE}.svc.${CLUSTER_DOMAIN}."
API_HOST="api.${NAMESPACE}.svc.${CLUSTER_DOMAIN}."

k() {
  kubectl --context "$CONTEXT" -n "$NAMESPACE" "$@"
}

cleanup() {
  k delete pod network-unauthorized \
    --ignore-not-found=true \
    --wait=false > /dev/null || true
}

trap cleanup EXIT

echo "=== Verify network policies ==="

k get networkpolicies

for policy in \
  default-deny-ingress \
  postgres-ingress \
  api-ingress \
  web-ingress \
  gateway-ingress
do
  k get networkpolicy "$policy" > /dev/null
done

echo "=== Authorized database connection ==="

k exec deployment/api -c api -- node -e '
const net = require("node:net");

const socket = net.createConnection(
  5432,
  process.argv[1]
);

socket.setTimeout(5000);

socket.on("connect", () => {
  console.log("Authorized database connection succeeded.");
  socket.destroy();
  process.exit(0);
});

socket.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});

socket.on("timeout", () => {
  console.error("Authorized connection timed out.");
  socket.destroy();
  process.exit(1);
});
' "$POSTGRES_HOST"

echo "=== Unauthorized test pod ==="

k run network-unauthorized \
  --image=busybox:1.37 \
  --restart=Never \
  --command -- sleep 600

k wait --for=condition=Ready \
  pod/network-unauthorized \
  --timeout=120s

echo "=== DNS resolution ==="

k exec network-unauthorized -- \
  nslookup "$POSTGRES_HOST"

k exec network-unauthorized -- \
  nslookup "$API_HOST"

echo "=== Verify probe capabilities ==="

k exec network-unauthorized -- \
  sh -ec 'command -v nc; command -v timeout'

assert_blocked() {
  local host="$1"
  local port="$2"
  local output

  echo "Checking isolation: ${host}:${port}"

  output="$(k exec network-unauthorized -- \
    sh -c '
      timeout 5 nc "$1" "$2" </dev/null >/dev/null 2>&1
      result=$?
      printf "PROBE_EXIT=%s\n" "$result"
    ' sh "$host" "$port")"

  case "$output" in
    PROBE_EXIT=124|PROBE_EXIT=143)
      echo "PASS: Connection blocked by timeout."
      ;;
    PROBE_EXIT=0)
      echo "ERROR: Unauthorized connection succeeded."
      exit 1
      ;;
    *)
      echo "ERROR: Unexpected probe result: $output"
      exit 1
      ;;
  esac
}

echo "=== PostgreSQL isolation ==="
assert_blocked "$POSTGRES_HOST" 5432

echo "=== API isolation ==="
assert_blocked "$API_HOST" 3001

echo "=== WebSocket isolation ==="
assert_blocked "$API_HOST" 1235

echo "All network isolation checks passed."
