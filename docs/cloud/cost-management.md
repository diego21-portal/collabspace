# Cloud Cost Management

## Objective

Prevent unauthorized cloud expenditure and establish
cost-aware infrastructure engineering practices.

## AWS Billable Components

- EC2 instance runtime.
- EBS storage.
- Public IPv4 addresses.
- CloudWatch alarms and additional metrics.
- Network data transfer.
- Optional snapshots and backups.
- Potential burstable instance CPU credit charges.

## Cost Optimization

- Use a single EC2 instance for initial deployments.
- Avoid NAT Gateways and managed load balancers.
- Avoid unnecessary managed services.
- Use basic EC2 monitoring.
- Evaluate ARM64 compute compatibility.
- Stop unused compute instances when appropriate.
- Remove unused resources after authorized testing.

Stopping EC2 does not necessarily eliminate storage
or other associated infrastructure charges.

## Deployment Approval

Before provisioning:

1. Verify current regional AWS pricing.
2. Review the Terraform execution plan.
3. Estimate monthly operational costs.
4. Configure billing alerts or budgets where available.
5. Obtain explicit deployment authorization.

AWS budgets and alerts are not guaranteed spending caps.

## Pricing Resources

- https://calculator.aws/
- https://aws.amazon.com/ec2/pricing/
- https://aws.amazon.com/ebs/pricing/
- https://aws.amazon.com/cloudwatch/pricing/

## Current Status

Cloud v0.2.0 is designed for credential-free infrastructure
validation.

No real AWS deployment is required for this release.

The project does not claim that the proposed infrastructure
qualifies for free-tier usage.
