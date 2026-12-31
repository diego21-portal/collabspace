# Changelog

## v0.6.0 - Kubernetes and Helm

- Added Helm application chart.
- Added Kind and Calico validation.
- Added Kubernetes network isolation.
- Added persistent PostgreSQL deployment.
- Added migration and recovery testing.
- Added Kubernetes CI and Helm lifecycle tests.



## v0.5.0 - CI/CD Engineering

- Immutable artifact validation and delivery policy.
- Build-once container release workflow.
- Digest-based registry promotion.
- Delivery unit tests and CI workflow.
- Staging and production delivery channels.
- Registry rollback procedure.


All notable cloud infrastructure changes are documented here.


## [0.4.0]

### Added

- Multi-architecture Docker builds.
- Docker Bake configuration.
- Container validation and vulnerability scanning.
- GHCR release publication.
- SBOM and build provenance.
- Container engineering documentation.

## [0.3.0]

### Added

- Modular OCI networking, security and compute.
- AMD64 and ARM64 compute configurations.
- OCI bootstrap and infrastructure tests.
- OCI architecture documentation and ADR.

## [0.2.0]

### Added

- Modular AWS networking, security and compute.
- EC2 AMD64 and ARM64 configurations.
- Encrypted GP3 storage and mandatory IMDSv2.
- IAM instance profile and CloudWatch CPU alarm.
- Docker bootstrap through cloud-init.
- AWS infrastructure tests and CI integration.
- AWS architecture, FinOps and release documentation.

### Security

- Restricted SSH and HTTPS access.
- Cloud provisioning disabled by default.

## [0.1.1]

### Fixed

- Cloud architecture documentation.
- Missing architecture decision record.
- Root README and documentation navigation.

### Added

- Automated documentation integrity checks.

## [0.1.0]

### Added

- Provider-independent deployment contract.
- Local Terraform environment.
- AWS and OCI provider foundations.
- AMD64 and ARM64 configuration support.
- Infrastructure unit and mock-provider tests.
- Cloud-init bootstrap configuration.
- Infrastructure validation script.
- Infrastructure CI workflow.
- Security policy.
- Architecture documentation and ADR.

### Limitations

- No cloud resources are provisioned.
- Real cloud deployment remains unverified.
