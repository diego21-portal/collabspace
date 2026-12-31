# CollabSpace Cloud Architecture

## Current Version

Cloud v0.6.0 - CI/CD Engineering

## Architecture Strategy

CollabSpace uses a cloud-agnostic application architecture
with provider-specific infrastructure implementations.

## Logical Architecture

~~~mermaid
flowchart TD
    GitHub[GitHub Repository] --> CI[Infrastructure CI]
    CI --> Contract[Deployment Contract]
    Contract --> Local[Local Validation]
    Contract --> AWS[AWS Environment]
    Contract --> OCI[OCI Foundations]

    subgraph AWS_Infrastructure
        AWS --> Network[VPC and Public Subnet]
        Network --> Security[Security Groups]
        Security --> Compute[EC2 Instance]
        Compute --> EBS[Encrypted EBS]
        Compute --> IAM[IAM Instance Profile]
        Compute --> Monitoring[CloudWatch]
        Compute --> Bootstrap[Cloud-init]
    end

    Bootstrap --> Docker[Docker Engine]

    subgraph Target_Application_Runtime
        Docker -. Future deployment .-> Caddy[Caddy]
        Caddy --> Web[Next.js]
        Caddy --> API[NestJS]
        API --> DB[PostgreSQL]
    end
~~~

## Architecture Layers

1. Application.
2. Container runtime.
3. Operating system bootstrap.
4. Infrastructure as Code.
5. Cloud provider resources.
6. Continuous integration and testing.

## Implementation Status

| Component | Status |
|---|---|
| Shared deployment contract | Implemented |
| AWS networking | Implemented |
| AWS security | Implemented |
| AWS compute | Implemented |
| AWS cloud-init | Implemented |
| OCI infrastructure | Terraform foundations implemented |
| Kubernetes | Planned |
| Live AWS deployment | Unverified |

## Security Principles

- Explicit network allowlists.
- Least-privilege identities.
- Encrypted storage.
- Mandatory IMDSv2.
- Private application database networking.
- No credentials in source control.
- No unauthorized cloud provisioning.

## Related Documentation

- [AWS Infrastructure](aws.md)
- [Cost Management](cost-management.md)
- [Cloud Roadmap](roadmap.md)
- [Infrastructure README](../../infrastructure/README.md)
- [ADR 0001](adr/0001-cloud-agnostic-foundations.md)
- [ADR 0002](adr/0002-aws-single-instance.md)


## OCI Infrastructure - v0.3.0

OCI now includes provider-specific network,
security and compute modules.

See [OCI Infrastructure](oci.md) and
[ADR 0003](adr/0003-oci-multicloud.md).

## Multi-Architecture Containers

Docker Buildx produces AMD64 and ARM64 images
for distribution through GHCR.

See [Container Engineering](containers.md).


## Continuous Delivery

Cloud v0.5.0 promotes verified OCI artifacts by digest.

See [CI/CD Engineering](cicd.md) and
[ADR 0005](adr/0005-immutable-delivery.md).

## Kubernetes Deployment

The Kubernetes deployment preserves the existing
CollabSpace HTTPS and WebSocket routing contracts.

```mermaid
flowchart TD
    GHCR --> Helm
    Helm --> Gateway
    Gateway --> Web
    Gateway --> API
    API --> PostgreSQL
    Migration --> PostgreSQL
    PostgreSQL --> PVC
See Kubernetes Engineering.
```