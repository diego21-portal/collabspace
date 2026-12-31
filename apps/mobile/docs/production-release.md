# Production release runbook

## Architecture
Mobile -> HTTPS public gateway (Caddy) -> NestJS API -> private PostgreSQL. Hybrid editing opens the public Next.js origin and uses its own authenticated web session. AWS and OCI infrastructure are separate from this mobile release; see ../../../docs/cloud/architecture.md and containers.md. Never expose database or provider credentials in EXPO_PUBLIC variables. The API URL must be an origin because clients already use /api paths.

## Environment
Set EXPO_PUBLIC_API_URL and EXPO_PUBLIC_WEB_URL to the actual deployed HTTPS origins. Run `pnpm --filter @collabspace/mobile release:cloud` with exported variables. This checks syntax only. Verify TLS, DNS, CORS, native Origin and Bearer handling, cookie handling on web, gateway no-redirect API routes and collaboration separately. Use isolated staging accounts. Do not log tokens or response bodies.

## Quality gates
- Frozen lockfile, release metadata, lint, TypeScript, Jest, coverage review, Android/iOS/web exports, monorepo checks.
- On real Android and iOS devices: login, logout, session expiry, denied membership, offline recovery, slow network, account switching, keyboard, font scaling, light/dark, reduced motion, document edits, Kanban mutations, resources and search.
- Verify no stale data after logout and no duplicate mutation on failure. Validate accessibility with TalkBack and VoiceOver. Measure startup and scrolling on a low-end device; no performance claim without measurement.
- Verify actual AWS/OCI deployment with staging smoke tests. Infrastructure code does not prove a running service.

## Distribution
Link EAS project using authorized account; verify existing application identifiers, signing and store ownership. Configure preview and production environment variables in EAS. Build preview APK and iOS internal distribution, test on devices, then build production AAB and iOS archive. Do not publish until QA signoff. Expo export is not a signed build. Keep prior signed artifacts and backend compatibility for rollback; do not move published tags.

## Known limitations
Hybrid editor requires web login; no native CRDT, push notification service or binary file transfers. Dashboard counts limited to 100 entries. Motion uses React Native Animated and native stack/tab transitions, not a custom Reanimated gesture engine. No telemetry service or certificate pinning added. Existing transport limits and platform redirect behavior still require device verification.
