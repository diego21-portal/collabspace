# Oracle Cloud Infrastructure Engineering

## Overview

Cloud v0.3.0 introduces modular OCI infrastructure
using Terraform.

## Components

- Virtual Cloud Network.
- Public subnet and Internet Gateway.
- Route table.
- Restricted Network Security Group.
- Dedicated security list.
- AMD64 and ARM64 compute shapes.
- Boot volume and encryption in transit.
- Instance monitoring configuration.
- Ubuntu and Docker bootstrap.

## Security

SSH and HTTPS require explicit IPv4 allowlists.
Application and database ports are not publicly exposed.
Legacy instance metadata endpoints are disabled.

## Validation

Infrastructure tests use Terraform mock providers.
No cloud credentials or real resources are required.

## Deployment Requirements

Real provisioning requires an authorized OCI account,
compartment OCID, availability domain, compatible
Ubuntu image OCID and administrator public SSH key.

Provisioning remains disabled by default.

## Limitations

Live OCI deployment remains unverified.
Compute availability and free-tier eligibility are
not guaranteed.

Monitoring alarms, notification delivery, backups,
high availability and application deployment
automation require further implementation.
