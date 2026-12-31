# ADR 0004: Multi-Architecture Containers

## Status

Accepted.

## Context

AWS and OCI infrastructure support AMD64 and ARM64
compute architectures.

CollabSpace requires portable application images.

## Decision

Use Docker Buildx, BuildKit, Docker Bake and GHCR
to build and distribute multi-platform images.

Preserve the existing shared application Dockerfile.

Generate SBOM and build provenance during publication.

## Consequences

- Portable application images.
- Consistent release references.
- Automated architecture validation.
- Increased CI execution time under emulation.
- Additional container registry management.
- Native ARM64 integration testing remains necessary.
