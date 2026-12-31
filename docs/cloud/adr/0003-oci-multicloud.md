# ADR 0003: OCI Multicloud Infrastructure

## Status

Accepted.

## Context

CollabSpace requires infrastructure portability
between AWS and Oracle Cloud Infrastructure.

## Decision

Implement provider-specific Terraform modules
while preserving the shared deployment contract
and Docker-based application runtime.

Support AMD64 and ARM64 compute architectures.

## Consequences

- Reproducible provider-specific infrastructure.
- Shared application architecture.
- Credential-free infrastructure testing.
- Additional provider maintenance requirements.
- Live deployment remains unverified.
