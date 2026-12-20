# CollabSpace Cloud Architecture

## Status

Infrastructure Foundations - v0.1.1

## Architecture Strategy

CollabSpace uses a cloud-agnostic application architecture
with provider-specific infrastructure implementations.

The existing Docker and Caddy deployment remains the
application runtime foundation.

## Logical Architecture

~~~mermaid
flowchart TD
    GitHub[GitHub Repository] --> CI[Infrastructure CI]
    CI --> Contract[Terraform Deployment Contract]
    Contract --> Local[Local Validation]
    Contract --> AWS[AWS Foundation]
    Contract --> OCI[OCI Foundation]
    AWS -. Future provisioning .-> Bootstrap[Cloud-init]
    OCI -. Future provisioning .-> Bootstrap
    Bootstrap -. Future integration .-> Runtime[Docker Runtime]
    Runtime --> Caddy[Caddy Reverse Proxy]
    Caddy --> Web[Next.js]
    Caddy --> API[NestJS]
    API --> DB[PostgreSQL]
~~~

## Architecture Layers

1. Application layer.
2. Container runtime layer.
3. Operating system bootstrap layer.
4. Infrastructure as Code layer.
5. Cloud provider layer.
6. Continuous integration and validation layer.

## Security Principles

- Explicit network allowlists.
- Least-privilege identities.
- Private database networks.
- No credentials in source control.
- No automatic cloud provisioning.
- Reproducible infrastructure configuration.

## Validation Strategy

Terraform tests validate the shared deployment contract.
Mock providers validate AWS and OCI configurations.
GitHub Actions validates Terraform and cloud-init.

## Current Limitations

- No real cloud resources are provisioned.
- Production cloud deployment remains unverified.
- Cloud-init is not a complete application installer.

## Related Documentation

- [Infrastructure README](../../infrastructure/README.md)
- [Architecture Decision Record](adr/0001-cloud-agnostic-foundations.md)
- [Cloud Roadmap](roadmap.md)
- [Platform Deployment](../deployment.md)
