# Multi-Architecture Container Engineering

## Version

Cloud v0.4.0

## Supported Platforms

- linux/amd64
- linux/arm64

## Build Architecture

Docker Buildx and BuildKit provide multi-platform
application builds using the existing deployment Dockerfile.

Docker Bake defines reusable build configuration.

## Container Registry

Release images are published to:

ghcr.io/diego21-portal/collabspace

Cloud release tags remain independent of Platform
and Mobile release versions.

## Security

- Non-root runtime.
- Frozen pnpm dependency lockfile.
- Container vulnerability scanning.
- Software Bill of Materials.
- Build provenance.
- Restricted GitHub Actions permissions.

## Validation

Each architecture is built and tested independently.

Validation checks Node.js architecture, application
artifacts, runtime user and required system tools.

## Limitations

Full application integration testing on native ARM64
hardware remains pending.

No production cloud deployment is performed.

Image signing, immutable deployment references and
advanced delivery automation are future milestones.
