# Mobile production runbook

## Before release
- Confirm HTTPS API and web origins, deployment ownership and session isolation.
- Confirm Android/iOS identifiers are unique before linking EAS.
- Run all local gates and review CI. Test logout, expired sessions, membership revocation, conflicts, offline/reconnect, native redirect behavior and app restart on devices.
- Never put secrets in EXPO_PUBLIC variables. Do not log tokens, document contents or raw URLs.

## Build
Link the Expo project using EAS CLI with your own account. Use preview for internal APK testing and production for store builds. Configure signing credentials in EAS, not Git. Expo export is a JS bundle, not a signed APK/AAB.

## Incident response
Stop rollout on auth or data-loss regressions. Revoke compromised sessions server-side. Restore the last verified release using the platform rollout controls; do not downgrade database schema blindly. Record sanitized reproduction steps and affected version.

## Remaining launch blockers
Native CRDT, binary file transfers and notifications remain unimplemented. Verify device security and signed builds before claiming production readiness.
