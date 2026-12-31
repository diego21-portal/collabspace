# CollabSpace CI/CD Engineering

## Version

Cloud v0.5.0.

## Objectives

- Build candidate artifacts once per architecture.
- Validate runtime behavior using immutable digests.
- Scan candidate images before release promotion.
- Publish verified multi-platform OCI indexes.
- Support controlled staging and production channels.
- Support rollback through previous release digests.

## Delivery architecture

~~~mermaid
flowchart TD
    PR[Pull Request] --> CI[Continuous Integration]
    CI --> Merge[Main Branch]
    Merge --> Release[GitHub Release]
    Release --> AMD[Native AMD64 Build]
    Release --> ARM[Native ARM64 Build]
    AMD --> Registry[GHCR Candidate Artifacts]
    ARM --> Registry
    Registry --> Security[Runtime and Security Validation]
    Security --> Index[Verified OCI Release Index]
    Index --> Staging[Staging Registry Channel]
    Staging --> Production[Production Registry Channel]
    Production --> Rollback[Previous Release Digest]
~~~

## Security

- Pull requests do not publish container releases.
- Release workflows use repository-scoped permissions.
- Promotion requires a version and an immutable digest.
- Production promotion requires the same staging digest.
- Cloud credentials are not required.
- Cloud provisioning remains disabled.

Candidate images are not approved deployment artifacts.

## Environments

Staging and production are logical delivery environments.

The current implementation promotes registry references.
It does not deploy applications to live cloud servers.

GitHub environment protection rules should restrict
production promotion to authorized maintainers.

## Rollback

Select a previously verified release and its digest.

Promote it to staging before promoting it to production.

Registry rollback does not restore database contents.
Database migration compatibility must be evaluated
before any future live deployment.

## Future identity integration

AWS workload identity federation through GitHub OIDC
is planned for future cloud deployment automation.

OCI authentication must be evaluated against supported
identity federation mechanisms before implementation.

No cloud trust relationships are created by this release.

## Limitations

- No live AWS or OCI deployment.
- No production traffic switching.
- No cryptographic release signing.
- No full native ARM64 application integration suite.
- Security scanning is limited to the configured policy.
- Registry promotion does not prove application health.
