# ADR 0001: Cloud-Agnostic Infrastructure Foundations

## Status

Accepted.

## Context

CollabSpace requires reproducible infrastructure supporting
multiple cloud providers without rewriting application logic.

Infrastructure development and testing should not require
permanent cloud accounts.

## Decision

- Use Terraform for Infrastructure as Code.
- Maintain a shared deployment contract.
- Separate AWS and OCI provider configurations.
- Reuse the existing Docker and Caddy deployment.
- Use mock providers for credential-free testing.
- Use cloud-init for Linux server bootstrap.

## Consequences

### Benefits

- Reduced application-level vendor lock-in.
- Reproducible infrastructure configuration.
- Independent infrastructure versioning.
- Credential-free automated testing.

### Trade-offs

- Provider-specific resources require separate implementations.
- Mock tests cannot prove real cloud compatibility.
- Real provisioning requires credentials and cost review.
- Additional operational complexity must be managed.

## Alternatives Considered

- Manual server configuration.
- AWS-only infrastructure.
- Oracle-only infrastructure.
- Immediate Kubernetes deployment.

These alternatives were deferred in favor of incremental
cloud infrastructure engineering.
