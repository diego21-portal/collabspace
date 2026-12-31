# ADR 0006 - Kubernetes and Helm

## Status

Accepted.

## Context

CollabSpace Cloud requires a reproducible orchestration
model beyond Docker Compose.

## Decision

Introduce Kubernetes and Helm while preserving the
existing container image and application routing contracts.

Use Kind for ephemeral validation and Calico for
NetworkPolicy enforcement.

Use a single API replica and PostgreSQL StatefulSet.

Deploy application images using immutable OCI digests.

## Consequences

Benefits:

- Reproducible deployment configuration.
- Declarative service orchestration.
- Automated integration validation.
- Persistent storage.
- Explicit network isolation.
- Helm release lifecycle management.

Trade-offs:

- Increased operational complexity.
- Temporary API downtime during replacement.
- Single-instance database availability.
- No automatic database schema rollback.
- Additional CI execution time.

Managed Kubernetes deployment remains outside this milestone.