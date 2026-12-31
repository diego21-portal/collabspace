# ADR 0005 - Immutable Artifact Delivery

## Status

Accepted.

## Context

Cloud v0.4.0 introduced native multi-architecture
container builds and vulnerability scanning.

The previous release workflow rebuilt images after
runtime validation and security scanning.

This created a risk of publishing artifacts that
were not identical to the validated images.

## Decision

Build each architecture-specific candidate once.

Publish candidate artifacts to GHCR and identify
them using immutable SHA256 digests.

Validate and scan the published candidates.

Create the release OCI index from verified digests.

Promote release indexes without rebuilding images.

Use GitHub environments for controlled promotion.

## Consequences

### Positive

- Improved artifact traceability.
- Reduced redundant release builds.
- Consistent artifact identity.
- Repeatable registry promotion.
- Digest-based rollback.

### Negative

- Candidate artifacts require registry storage.
- Failed candidates may remain in the registry.
- Registry access is required for release validation.
- Live deployment requires additional automation.

## Alternatives considered

- Rebuilding images for each environment.
- Deploying mutable latest tags.
- Direct cloud deployment from pull requests.

These alternatives were rejected for this milestone.

## Scope

No real cloud resources are provisioned.

Live deployment and database rollback are outside
the scope of this architecture decision.
