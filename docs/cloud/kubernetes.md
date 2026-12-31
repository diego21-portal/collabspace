# Kubernetes and Helm Engineering

## Overview

CollabSpace Cloud v0.6.0 introduces Kubernetes orchestration
through a configurable Helm application chart.

## Architecture

- Next.js web deployment.
- NestJS API and authenticated WebSocket service.
- PostgreSQL StatefulSet with persistent storage.
- Prisma migration jobs.
- Caddy HTTPS gateway.
- Kubernetes NetworkPolicies.
- External database credentials.
- Immutable application image references.

## Deployment Model

The application runs inside a dedicated namespace.
Internal services use ClusterIP networking.

The local gateway is accessed through kubectl port-forward.
No public cloud load balancer is provisioned.

## Validation

The Kubernetes CI workflow validates:

- Helm rendering and Kubernetes schemas.
- Invalid configuration rejection.
- Application deployment and migrations.
- HTTPS application integration.
- Network isolation with Calico.
- Pod recovery and database persistence.
- Helm upgrade and rollback.

## Operational Limitations

The API remains single-replica because distributed
collaboration state has not been validated.

PostgreSQL is a single-instance development database.

Helm rollback does not revert database migrations.

Local TLS certificates are not publicly trusted.

The deployment is not certified for production workloads.

No EKS or OKE resources are provisioned.