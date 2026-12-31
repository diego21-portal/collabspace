# CollabSpace Mobile

Mobile client for the CollabSpace collaborative platform.

**Version:** 0.1.0 — Mobile Foundations

## Technology Stack

- Expo SDK 58
- React Native
- React
- TypeScript
- Expo Router
- Lucide React Native
- Jest
- React Native Testing Library
- pnpm

## Architecture

The application follows a feature-oriented architecture.

    src/
      app/             File-based routes
      components/      Reusable UI and layouts
      config/          Application configuration
      features/        Feature modules
      services/api/    HTTP infrastructure
      theme/           Design tokens and themes
      types/           Shared type declarations
    tests/             Automated tests

## Getting Started

Requirements:

- Node.js 26
- pnpm 10.28.2
- Expo Go compatible with Expo SDK 58

From the repository root:

    pnpm install --frozen-lockfile
    pnpm dev:mobile

For GitHub Codespaces:

    pnpm dev:mobile:tunnel

Scan the QR code using Expo Go.

## Environment Variables

Copy .env.example to .env when API access is required.

    EXPO_PUBLIC_API_URL=https://your-api.example.com

The API URL must use HTTPS.

Public Expo environment variables must never contain
credentials, private keys or authentication tokens.

## Available Commands

    pnpm --filter @collabspace/mobile lint
    pnpm --filter @collabspace/mobile typecheck
    pnpm --filter @collabspace/mobile test
    pnpm --filter @collabspace/mobile test:coverage
    pnpm --filter @collabspace/mobile build

## Version 0.1.0 Scope

- Mobile application foundations
- Feature-oriented architecture
- Responsive navigation
- Home, Workspaces, Activity and Profile screens
- Light and dark themes
- Reusable UI components
- HTTP client infrastructure
- Environment configuration
- Centralized API error handling
- Automated testing
- GitHub Actions integration

## Known Limitations

- Authentication is not implemented.
- Workspace synchronization is not implemented.
- Document editing is not implemented.
- Real-time collaboration is not implemented.
- Offline synchronization is not implemented.
- Push notifications are not implemented.
- Standalone Android and iOS distribution is pending.

## Roadmap

- v0.2.0: Authentication
- v0.3.0: Workspace management
- v0.4.0: Document management
- v0.5.0: Mobile editor
- v0.6.0: Real-time collaboration
- v0.7.0: Offline synchronization
- v0.8.0: Notifications and activity
- v0.9.0: Security and performance
- v0.10.0: Release candidate
- v1.0.0: Stable mobile release

## Repository

https://github.com/diego21-portal/collabspace

## Authentication — v0.2.0

The mobile application shares the existing CollabSpace
identity and session database.

Native clients authenticate through:

- POST /api/auth/mobile/login
- POST /api/auth/register
- GET /api/auth/me
- POST /api/auth/logout

Native opaque session tokens are stored using
Expo SecureStore. Web clients retain cookie-based
authentication.

Configure EXPO_PUBLIC_API_URL with the trusted HTTPS
deployment origin, without a trailing /api prefix.

Never store passwords, session tokens or deployment
credentials in environment files committed to Git.

Registration creates an account. Users subsequently
sign in using their credentials.

Workspace synchronization, offline editing and
real-time collaboration are outside this release.

## Workspace Management — v0.3.0

The mobile application integrates the existing
authenticated workspace REST API.

### Supported operations

- GET /api/workspaces
- POST /api/workspaces
- GET /api/workspaces/:id

### Features

- Workspace directory.
- Local case-insensitive search.
- Workspace creation.
- Workspace details and membership roles.
- Loading, empty and error states.
- Authenticated requests and session verification.

### Architecture

Workspace screens consume a dedicated API service.
Authentication credentials remain managed by AuthProvider.
Authorization is enforced by the backend.

The directory is limited to 100 results by the existing API.
Search operates on the returned directory.

Workspace creation is not automatically retried when
the operation result is uncertain.

### Out of scope

- Workspace deletion and renaming.
- Membership administration.
- Document editing.
- Offline synchronization.
- Real-time collaboration.

No new dependencies or database migrations are required.
