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

# Changelog

All notable changes to CollabSpace Mobile will be
documented in this file.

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
