#!/usr/bin/env bash
# Deterministic regression tests; no Docker, network, TLS server or delay needed.
set -euo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cat > "$work/curl" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
# Verify the probe uses the CI-only loopback destination and preserves SNI.
[[ " $* " == *' --resolve localhost:8443:127.0.0.1 '* ]]
[[ "${*: -1}" == "$SMOKE_URL" ]]
count=$(cat "$SMOKE_COUNT")
count=$((count + 1))
printf '%s\n' "$count" > "$SMOKE_COUNT"
line=$(sed -n "${count}p" "$SMOKE_FIXTURE")
if [ -z "$line" ]; then line=$(tail -n 1 "$SMOKE_FIXTURE"); fi
read -r code status <<< "$line"
printf '%s' "$status"
exit "$code"
STUB
printf '#!/usr/bin/env bash\nexit 0\n' > "$work/sleep"
chmod +x "$work/curl" "$work/sleep"
export PATH="$work:$PATH"
export SMOKE_COUNT="$work/count" SMOKE_FIXTURE="$work/fixture"
passed=0
check() {
  local name=$1 mode=$2 expected_exit=$3 expected_calls=$4 actual_exit=0
  shift 4
  printf '%s\n' "$@" > "$SMOKE_FIXTURE"
  printf '0\n' > "$SMOKE_COUNT"
  if [ "$mode" = ready ]; then export SMOKE_URL=https://localhost:8443/api/health; else export SMOKE_URL=https://localhost:8443/; fi
  bash "$root/scripts/smoke-http.sh" "$mode" > "$work/log" 2>&1 || actual_exit=$?
  if [ "$actual_exit" != "$expected_exit" ] || [ "$(cat "$SMOKE_COUNT")" != "$expected_calls" ]; then
    echo "FAIL: $name" >&2; cat "$work/log" >&2; exit 1
  fi
  echo "PASS: $name"
  passed=$((passed + 1))
}
check 'ready immediate 200' ready 0 1 '0 200'
check 'ready TLS 35 then 200' ready 0 2 '35 000' '0 200'
check 'ready refused and upstream unavailable' ready 0 4 '7 000' '0 502' '0 503' '0 200'
check 'ready rejects 403' ready 1 1 '0 403' '0 200'
check 'ready rejects 500' ready 1 1 '0 500' '0 200'
check 'ready incomplete 200 rejected' ready 1 1 '56 200'
check 'ready bounded timeout' ready 1 15 '28 000'
check 'denied immediate 403' denied 0 1 '0 403'
check 'denied TLS 35 then 403' denied 0 2 '35 000' '0 403'
check 'denied rejects 200 even if next would be 403' denied 1 1 '0 200' '0 403'
check 'denied rejects upstream 503' denied 1 1 '0 503' '0 403'
check 'denied rejects 500' denied 1 1 '0 500'
check 'denied incomplete 403 rejected' denied 1 1 '56 403'
check 'denied bounded TLS failure' denied 1 15 '35 000'
check 'unexpected curl error rejected' ready 1 1 '60 000'
echo "$passed smoke probe regression tests passed"
