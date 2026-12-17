#!/usr/bin/env bash
# CI-only TLS probe: never use this self-signed-certificate policy in production.
set -euo pipefail
case "${1:-}" in
  ready) path=/api/health; expected=200 ;;
  denied) path=/; expected=403 ;;
  *) echo 'Usage: bash scripts/smoke-http.sh ready|denied' >&2; exit 2 ;;
esac
# Compose publishes IPv4 loopback only. Keep localhost as TLS SNI and Host.
url="https://localhost:8443${path}"
for attempt in {1..15}; do
  if status=$(curl -ksS --noproxy '*' --resolve localhost:8443:127.0.0.1 \
    --connect-timeout 3 --max-time 5 -o /dev/null -w '%{http_code}' "$url"); then
    if [ "$status" = "$expected" ]; then
      echo "Smoke $1: HTTP $status (attempt $attempt)"
      exit 0
    fi
    # Only readiness may wait for an unavailable upstream. The negative ACL
    # test must fail on every completed HTTP response other than 403.
    if [ "$1" = ready ] && [[ "$status" =~ ^(502|503|504)$ ]]; then
      echo "Upstream not ready (attempt $attempt/15, HTTP $status)" >&2
    else
      echo "Smoke $1: expected HTTP $expected, got $status" >&2
      exit 1
    fi
  else
    code=$?
    # A truncated response is not a successful check, even with the right status.
    if [ "$status" != 000 ] && [ -n "$status" ]; then
      echo "Incomplete HTTP response: status=$status curl=$code" >&2
      exit 1
    fi
    case "$code" in
      7|28|35|52|55|56) echo "TLS transport not ready (attempt $attempt/15, curl=$code)" >&2 ;;
      *) echo "Unexpected curl failure: $code" >&2; exit 1 ;;
    esac
  fi
  if [ "$attempt" -lt 15 ]; then sleep 2; fi
done
echo "Smoke $1: never received HTTP $expected before the retry limit" >&2
exit 1
