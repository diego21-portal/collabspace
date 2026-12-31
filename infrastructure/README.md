# CollabSpace Cloud Infrastructure

Cloud infrastructure engineering for CollabSpace Platform.

## Version

Cloud v0.6.0 - CI/CD Engineering

Platform compatibility target: v1.0.0.

## Objectives

- Provider-independent deployment contracts.
- AWS and Oracle Cloud provider foundations.
- Reproducible infrastructure configuration.
- Credential-free infrastructure testing.
- Secure Linux bootstrap configuration.
- Automated infrastructure validation.

## Directory structure

- terraform/modules: shared infrastructure modules.
- terraform/environments: provider-specific configurations.
- cloud-init: Linux bootstrap configuration.
- scripts: infrastructure automation.

## Supported deployment targets

- Local validation.
- Amazon Web Services.
- Oracle Cloud Infrastructure.

## Requirements

- Terraform 1.9 or newer, below 2.0.
- Bash.
- Internet access for provider installation.

CI uses Terraform 1.17.3.

## Validation

From the repository root:

    bash infrastructure/scripts/validate.sh

## Security

No cloud credentials are required for the test suite.
No cloud resources are provisioned by this release.

See SECURITY.md for infrastructure security requirements.

## Current limitations

- No cloud networking or compute resources are created.
- No production cloud deployment has been validated.
- Cloud-init is a foundation, not a complete application installer.
- Provider-specific resource provisioning is planned for future releases.


## AWS Infrastructure Engineering - v0.2.0

AWS infrastructure now includes modular networking,
security, compute, encrypted storage, IAM and monitoring.

- [AWS Infrastructure](../docs/cloud/aws.md)
- [Cloud Architecture](../docs/cloud/architecture.md)
- [Cost Management](../docs/cloud/cost-management.md)
- [Release Notes](../docs/cloud/releases/v0.2.0.md)

Provisioning remains disabled by default.
Live AWS deployment remains unverified.


## OCI Infrastructure Engineering - v0.3.0

- [OCI Infrastructure](../docs/cloud/oci.md)
- [Release Notes](../docs/cloud/releases/v0.3.0.md)

Real provisioning remains disabled by default.

## Multi-Architecture Containers

- [Container Engineering](../docs/cloud/containers.md)
- [Release Notes](../docs/cloud/releases/v0.4.0.md)


## CI/CD Engineering - v0.5.0

- [Delivery Architecture](../docs/cloud/cicd.md)
- [Release Notes](../docs/cloud/releases/v0.5.0.md)
- [ADR 0005](../docs/cloud/adr/0005-immutable-delivery.md)

Delivery promotion uses immutable container digests.
No real cloud deployment is performed.

## Kubernetes and Helm

- [Kubernetes Engineering](../docs/cloud/kubernetes.md)
- [ADR 0006](../docs/cloud/adr/0006-kubernetes-helm.md)
- [Cloud v0.6.0](../docs/cloud/releases/v0.6.0.md)
