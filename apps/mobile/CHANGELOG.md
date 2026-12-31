# Changelog

All notable changes to CollabSpace Mobile are documented here.

## [1.0.0] - Unreleased

- Refined light/dark design system, animated dashboard and navigation.
- Real workspace overview, global search shortcut and account-scoped dashboard.
- Focus-aware cancellation and session generation guard.
- Cloud configuration verifier and multiplatform CI.

## [0.9.0] - Unreleased

- API path validation, cancellation and JSON size guard.
- Root render error recovery.
- Release metadata checks and EAS build profiles.

## [0.8.0] - Unreleased

- Shared file inventory, quota and deletion.
- Global search with scoped navigation.

## [0.7.0] - Unreleased

## [0.7.0] - Unreleased

- Hybrid collaboration activation, persisted previews and web editor access.

## [0.6.0] - Unreleased

### Added

- Workspace Kanban board.
- Task creation, editing and deletion.
- Task priorities and member assignments.
- Task status transitions.
- Local search and board statistics.
- Kanban model and API unit tests.

### Security

- Workspace-scoped API validation.
- Permission-aware task deletion.
- Optimistic concurrency verification.

## [0.5.0] - Unreleased

### Added

- Native block-based document editor.
- Paragraph and heading editing.
- Block-level formatting.
- List creation.
- Document content persistence.
- Unsaved changes navigation protection.
- Optimistic concurrency handling.
- Editor and save API unit tests.

### Security

- Document size and structure validation.
- Preservation of unsupported rich content.
- Collaborative documents remain read-only.

## [0.3.0] - Unreleased

### Added

- Authenticated workspace REST integration.
- Workspace directory and local search.
- Workspace creation and details.
- Membership role presentation.
- Reusable API query hook.
- Loading, empty and error states.
- Workspace validation and API contract tests.

### Changed

- Shared authenticated request transport.
- Session verification after unauthorized responses.
- Nested workspace navigation.
- Mobile application version updated to 0.3.0.

### Security

- Preserved opaque native sessions and web cookies.
- Workspace authorization remains server-side.
- No automatic retries for uncertain creation results.

### Limitations

- Workspace directory limited to the API's first 100 results.
- Documents and collaborative editing remain out of scope.
- Device-level integration requires verification.

## [0.2.0] - Unreleased

### Added

- Native authentication using opaque session tokens.
- Secure session storage with Expo SecureStore.
- Login and registration forms.
- Authentication context and session restoration.
- Protected navigation with Expo Router.
- Authenticated user profile and logout.
- Authentication validation and response tests.

### Changed

- Preserved existing web cookie authentication.
- Updated mobile application version to 0.2.0.
- Extended the shared backend session transport.

### Limitations

- Workspace synchronization remains out of scope.
- Device-level authentication and session integration
  must be verified before release.

## [0.1.0] - Unreleased

### Added

- Initial Expo and React Native mobile application.
- Integration with the CollabSpace monorepo.
- Independent mobile package versioning.
- Feature-oriented application architecture.
- Responsive navigation for phones and tablets.
- Home, Workspaces, Activity and Profile screens.
- Light and dark appearance support.
- CollabSpace design tokens and reusable components.
- HTTP client with cancellation and timeout support.
- Centralized API error handling.
- Environment configuration.
- Automated unit and component tests.
- Mobile continuous integration workflow.
- Mobile development documentation.

### Security

- HTTPS-only API configuration.
- Local environment files excluded from version control.

### Limitations

- Authentication and backend synchronization are
  scheduled for future releases.
