# Raw Idea: Profile Security

## Context
The /profile/security page currently renders a "coming soon" placeholder (StoreComingSoon component).
It needs to be implemented with real functionality.

## Problems to solve

1. **Change password** — Authenticated users who signed up with email/password can change their current password. Requires current password verification before allowing the change.

2. **Setup password for OAuth users** — Users who signed up via Google OAuth have no password set. They should be able to create one from the security page. Different UI from "change password": no "current password" field since they don't have one. After setting a password, they can log in with email+password in addition to Google.

3. **The profile/security page** — Replace the StoreComingSoon placeholder with real security forms. Detect whether the user is an OAuth-only user or email/password user and show the appropriate form/UI.

## Out of scope
- Change email (separate, complex feature with webhook confirmation)
- Two-factor authentication
- Account deletion
