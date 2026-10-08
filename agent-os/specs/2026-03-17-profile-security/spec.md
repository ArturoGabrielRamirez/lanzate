# Specification: Profile Security Page

## Goal
Replace the StoreComingSoon placeholder on `/profile/security` with functional password management forms, automatically detecting whether the user has a password identity (email/password) or is OAuth-only (Google) and showing the appropriate form.

## User Stories
- As an email/password user, I want to change my password from the security page so that I can keep my account secure, with my current password verified first.
- As a Google OAuth-only user, I want to set up a password from the security page so that I can also log in with email and password.

## Specific Requirements

**Identity detection logic**
- On the server (in the page component), call `requireAuth` to get the Supabase `authUser`
- Check `authUser.identities` array for an entry where `provider === 'email'`; if found the user has a password identity
- Pass a boolean prop like `hasPasswordIdentity` down to the client component that renders the correct form
- This detection must happen server-side to avoid flicker; the page component is already an async server component

**Change Password form (email/password users)**
- Three fields: currentPassword (plain string, required, no strength validation), password (with strength rules from `passwordField`), confirmPassword (must match)
- Reauthentication: the action must verify the current password by calling `supabase.auth.signInWithPassword` with the user's email and the provided currentPassword before updating
- If reauthentication fails, return an error using `AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS`
- On success, update password via `supabase.auth.updateUser({ password })`

**Setup Password form (OAuth-only users)**
- Two fields: password (with strength rules), confirmPassword (must match)
- No currentPassword field since the user has never set one
- On success, call `supabase.auth.updateUser({ password })` which adds the email identity to the user
- After success, the page should reflect the new state (user now has a password identity); use `revalidatePath` on the profile security route

**New Yup validation schemas**
- `changePasswordSchema`: currentPassword (required string, no strength rules), password (from `passwordField`, required), confirmPassword (oneOf ref to password, required)
- `setupPasswordSchema`: identical to the existing `resetPasswordSchema` (password + confirmPassword with strength rules); reuse `createResetPasswordSchema` from `schemaFactory.ts` directly rather than duplicating
- Add both schemas (and the `createChangePasswordSchema` factory) to `auth.schema.ts` and `schemaFactory.ts` following the established dual-file pattern
- Export inferred TypeScript types: `ChangePasswordInput`, `SetupPasswordInput`

**New server action: handleChangePasswordAction**
- Located at `features/auth/actions/handle-change-password.action.ts`
- Follow the exact pattern of `handleResetPasswordAction`: use `actionWrapper`, validate with schema, call Supabase, fire-and-forget activity log
- Steps: validate input, `requireAuth` to get authUser and dbUser, reauthenticate with `signInWithPassword(email, currentPassword)`, call `updateUser({ password })`, log activity, `revalidatePath`, return `formatSuccess`

**New server action: handleSetupPasswordAction**
- Located at `features/auth/actions/handle-setup-password.action.ts`
- Same pattern as above but without the reauthentication step
- Steps: validate input (setupPasswordSchema / resetPasswordSchema), `requireAuth`, call `updateUser({ password })`, log activity, `revalidatePath`, return `formatSuccess`

**New client components**
- `ChangePasswordForm`: uses `Form` wrapper with `yupResolver`, three `InputField` components (currentPassword, password, confirmPassword), LockIcon start icons, calls `handleChangePasswordAction`
- `SetupPasswordForm`: uses `Form` wrapper, two `InputField` components (password, confirmPassword), calls `handleSetupPasswordAction`
- `SecurityPageContent`: a thin client wrapper that receives `hasPasswordIdentity` prop and conditionally renders either `ChangePasswordForm` or `SetupPasswordForm`
- All three components go in `features/auth/components/`
- Follow the exact same component patterns as `PasswordResetForm` (yupResolver, Form wrapper, InputField, useTranslations, LockIcon)

**Activity log events**
- Add `PASSWORD_CHANGE` to `ACTIVITY_ACTIONS` in `activity-log.constants.ts` for the change-password flow
- Add `PASSWORD_SETUP` to `ACTIVITY_ACTIONS` for the OAuth setup-password flow
- Both actions fire-and-forget using the established `try { void insertActivityLog(...) } catch (e) { console.error(...) }` pattern

**i18n translation keys**
- Add translation keys under `auth.security` namespace for both `es.json` and `en.json`
- Keys needed: form field labels, placeholders, tooltips, submit button text, success/error messages for both forms
- Add page-level keys: section title, description text explaining each form's purpose
- Follow the same nesting pattern as `auth.resetPasswordUpdate.form`

**Update the security page**
- Replace `StoreComingSoon` with the new `SecurityPageContent` component in `app/[locale]/(private)/profile/security/page.tsx`
- The page is an async server component; call `requireAuth`, check `authUser.identities`, pass `hasPasswordIdentity` to `SecurityPageContent`

## Existing Code to Leverage

**`features/auth/actions/handle-reset-password.action.ts`**
- Near-identical pattern for the new actions: actionWrapper, schema validation, Supabase updateUser, fire-and-forget activity log
- The `handleSetupPasswordAction` can almost mirror this file exactly, just adding `requireAuth` and `revalidatePath`

**`features/auth/components/PasswordResetForm.tsx`**
- Exact component pattern to replicate: Form wrapper with yupResolver, InputField with LockIcon, useTranslations
- Both new form components should follow this structure with minimal deviation

**`features/auth/schemas/schemaFactory.ts` and `authFields.ts`**
- `createResetPasswordSchema` can be reused directly as the setup-password schema (same fields: password + confirmPassword)
- `passwordField` from `authFields.ts` provides the strength validation rules for the new password fields
- Follow the dual-file pattern (schema + schemaFactory) when adding `changePasswordSchema`

**`features/auth/utils/require-auth.ts`**
- Returns `{ authUser, dbUser }` where `authUser` is the full Supabase User object including `identities` array
- Use this in both the page component (for detection) and the actions (for authorization)

**`features/global/constants/activity-log.constants.ts`**
- Extend `ACTIVITY_ACTIONS` with `PASSWORD_CHANGE` and `PASSWORD_SETUP` following the existing naming convention

## Out of Scope
- Changing the user's email address (separate feature with confirmation flow)
- Two-factor authentication (2FA/MFA) setup or management
- Account deletion or deactivation
- Session management (viewing/revoking active sessions)
- OAuth provider linking/unlinking (connecting or disconnecting Google)
- Password strength meter UI component (just use field validation)
- Sending a confirmation or notification email after password change (not in raw idea requirements)
- Rate limiting on the password change endpoint (handled at Supabase level)
- Changing the profile layout or sidebar navigation
- Adding new database migrations (no schema changes needed; ActivityLog model already exists)
