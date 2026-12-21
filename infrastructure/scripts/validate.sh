#!/usr/bin/env bash

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TF_ROOT="${ROOT}/infrastructure/terraform"

trap 'echo "Infrastructure validation failed at line ${LINENO}" >&2' ERR

echo "=== CollabSpace Infrastructure Validation ==="

command -v terraform >/dev/null || {
  echo "Terraform is required." >&2
  exit 1
}

terraform version

echo "=== Formatting ==="

terraform fmt -check -recursive "${TF_ROOT}"

TARGETS=(
  "modules/deployment-contract"
  "modules/aws-network"
  "modules/aws-security"
  "modules/aws-compute"
  "modules/oci-network"
  "modules/oci-security"
  "modules/oci-compute"
  "environments/local"
  "environments/aws"
  "environments/oci"
)

for target in "${TARGETS[@]}"; do
  echo "=== Validating ${target} ==="

  terraform -chdir="${TF_ROOT}/${target}" \
    init -backend=false -input=false -lockfile=readonly

  terraform -chdir="${TF_ROOT}/${target}" validate

  if [[ -d "${TF_ROOT}/${target}/tests" ]]; then
    terraform -chdir="${TF_ROOT}/${target}" test
  fi
done

echo "=== Local infrastructure plan ==="

terraform -chdir="${TF_ROOT}/environments/local" \
  plan -input=false

echo "=== Infrastructure validation completed ==="
