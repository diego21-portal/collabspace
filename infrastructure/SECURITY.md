# Infrastructure Security Policy

## Scope

This policy applies to CollabSpace cloud infrastructure,
Terraform configurations and deployment automation.

## Security requirements

- Never commit cloud credentials or private SSH keys.
- Never commit Terraform state or binary plan files.
- Commit Terraform provider lock files.
- Use explicit network allowlists.
- Disable SSH password authentication.
- Disable direct root SSH access.
- Use least-privilege cloud identities.
- Keep application databases on private networks.
- Preserve HTTPS and secure WebSocket communication.
- Require review before provisioning cloud resources.

## Provisioning policy

Cloud v0.1.0 does not provision cloud resources.

Terraform apply and destroy operations must not be
executed against real cloud accounts without explicit
authorization and a reviewed infrastructure plan.

## Future improvements

- Remote encrypted Terraform state.
- Workload identity federation.
- Automated infrastructure security scanning.
- Secret management integration.
- Cloud audit logging.
