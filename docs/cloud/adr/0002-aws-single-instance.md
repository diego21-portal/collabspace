# ADR 0002: AWS Single-Instance Infrastructure

## Status

Accepted.

## Context

CollabSpace requires an initial AWS infrastructure
implementation that balances operational complexity,
security, portability and cost.

The existing application uses Docker Compose and Caddy.

## Decision

Implement a modular Terraform architecture consisting of:

- AWS Network module.
- AWS Security module.
- AWS Compute module.
- Shared deployment contract.
- Cloud-init bootstrap.
- Credential-free Terraform tests.

Use a single EC2 instance with encrypted EBS storage,
restricted network access and mandatory IMDSv2.

Support AMD64 and ARM64 compute architectures.

Keep resource provisioning disabled by default.

## Alternatives Considered

### Amazon EKS

Deferred because Kubernetes orchestration introduces
additional cost and operational complexity.

### Amazon ECS

Deferred to preserve the existing portable Docker runtime.

### Amazon RDS

Deferred to avoid additional infrastructure costs during
the initial engineering phase.

### Manual EC2 Configuration

Rejected because it reduces reproducibility and
automated validation capabilities.

## Positive Consequences

- Modular infrastructure implementation.
- Reduced initial operational complexity.
- Reproducible resource configuration.
- Application-level cloud portability.
- Automated infrastructure validation.

## Negative Consequences

- Single point of failure.
- Manual application deployment remains necessary.
- No managed database availability guarantees.
- Instance replacement may cause data loss.
- Real cloud compatibility requires deployment testing.

## Future Evolution

Multi-architecture containers, automated delivery,
Kubernetes, observability and disaster recovery will
be addressed in subsequent cloud milestones.
