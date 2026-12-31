# AWS Infrastructure Engineering

## Version

Cloud v0.2.0

## Overview

CollabSpace implements modular AWS infrastructure using
Terraform and a single-instance deployment architecture.

The application remains independent of the cloud provider.

## Infrastructure Components

| Component | Responsibility |
|---|---|
| VPC | Isolated virtual network |
| Public Subnet | EC2 network placement |
| Internet Gateway | Internet connectivity |
| Route Table | Network routing |
| Security Groups | Restricted network access |
| EC2 | Application compute |
| EBS GP3 | Encrypted root storage |
| IAM Instance Profile | Workload identity |
| CloudWatch | CPU utilization monitoring |
| Cloud-init | Linux and Docker bootstrap |

## Compute Architecture

- Operating system: Ubuntu Server 24.04 LTS.
- AMD64 instance type: t3.medium.
- ARM64 instance type: t4g.medium.
- Default root volume: 40 GiB.
- Storage encryption: enabled.
- IMDSv2: required.

## Network Security

- SSH restricted to explicitly authorized IPv4 addresses.
- HTTPS restricted to authorized client networks.
- HTTP available for redirects and ACME validation.
- Application and database ports are not publicly exposed.
- Outbound connectivity supports updates and bootstrap.

## Bootstrap

Cloud-init installs Docker Engine, Docker Compose and
required system dependencies.

Application deployment and secret configuration remain
separate operational procedures.

## Validation

From the repository root:

~~~bash
bash infrastructure/scripts/validate.sh
python3 infrastructure/scripts/validate-docs.py
~~~

Terraform mock providers allow infrastructure testing
without AWS credentials or real resource provisioning.

## Operational Restrictions

Infrastructure provisioning is disabled by default.

Real deployment requires explicit authorization,
valid AWS credentials, an administrative public SSH key,
network allowlists and a cost review.

Never commit credentials, private keys, Terraform state
or personal variable files.

## Known Limitations

- Single-instance architecture.
- No high availability.
- No managed database.
- No automated disaster recovery.
- No persistent public IP guarantee.
- Root storage is deleted on instance termination.
- CloudWatch alarms do not send notifications.
- Live AWS deployment remains unverified.
- ARM64 application runtime compatibility remains unverified.

## Related Documentation

- [Cloud Architecture](architecture.md)
- [Cost Management](cost-management.md)
- [Architecture Decision](adr/0002-aws-single-instance.md)
- [Infrastructure Security](../../infrastructure/SECURITY.md)
