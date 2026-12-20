# CollabSpace Cloud Architecture

## Status

Infrastructure Foundations - v0.1.0

## Architecture strategy

CollabSpace adopts a cloud-agnostic application architecture
with provider-specific infrastructure implementations.

The application runtime remains based on the existing
Docker deployment and Caddy reverse proxy.

## Logical architecture

```mermaid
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


## Paso 21. Architecture Decision Record

Un ADR registra las decisiones técnicas importantes del proyecto.

```bash
cat > docs/cloud/adr/0001-cloud-agnostic-foundations.md <<'EOF'
# ADR 0001: Cloud-Agnostic Infrastructure Foundations

## Status

Accepted.

## Context

CollabSpace requires reproducible infrastructure that can
support multiple cloud providers without rewriting the
application business logic.

Permanent cloud accounts are not currently required for
infrastructure development and validation.

## Decision

Use Terraform for Infrastructure as Code.

Maintain a shared deployment contract and separate
provider-specific AWS and OCI configurations.

Reuse the existing Docker and Caddy deployment.

Use Terraform mock providers for credential-free tests.

Use cloud-init for initial Linux server configuration.

## Consequences

Positive:

- Reduced application-level vendor lock-in.
- Reproducible infrastructure configuration.
- Credential-free validation.
- Independent infrastructure versioning.

Trade-offs:

- Provider-specific resources still require separate modules.
- Mock tests cannot prove real cloud deployment compatibility.
- Real provisioning requires credentials and cost review.
- Additional operational complexity must be managed.

## Alternatives considered

- Manual server configuration.
- AWS-only infrastructure.
- Oracle-only infrastructure.
- Immediate Kubernetes deployment.

These alternatives were deferred in favor of incremental,
portable infrastructure engineering.
