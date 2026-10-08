# Task Breakdown: Profile Security Page

## Overview
Total Tasks: 7 task groups, ~30 sub-tasks

Replace the `StoreComingSoon` placeholder on `/profile/security` with functional password management forms. Detect whether the user has a password identity (email/password) or is OAuth-only (Google) and render the appropriate form.

## Task List

### Task Group 1: Validation Schemas
**Dependencies:** None
**Commit scope:** Schema additions (changePasswordSchema + schemaFactory update)

- [x] 1.0 Add changePassword and setupPassword validation schemas
  - [x] 1.1 Add `createChangePasswordSchema` factory to `features/auth/schemas/schemaFactory.ts`
    - Import `AUTH_VALIDATION_MESSAGES` and existing helpers (`createPasswordField`)
    - Three fields:
      - `currentPassword`: plain `yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED)` -- no strength rules, just presence
      - `password`: `createPasswordField().required(...)` -- with strength validation
      - `confirmPassword`: `yup.string().oneOf([yup.ref('password')], ...).required(...)`
    - Export the factory function and re-export `ChangePasswordInput` type
    - Note: `setupPasswordSchema` does NOT need a new factory -- reuse `createResetPasswordSchema` directly
  - [x] 1.2 Add `changePasswordSchema` instance to `features/auth/schemas/auth.schema.ts`
    - Follow the exact pattern of `resetPasswordSchema` but with the three fields above
    - Export inferred type: `export type ChangePasswordInput = yup.InferType<typeof changePasswordSchema>`
    - Add type alias for clarity: `export type SetupPasswordInput = ResetPasswordInput` (since setup reuses the reset schema)
  - [x] 1.3 Update `features/auth/schemas/index.ts`
    - Schemas index already does `export * from` both files; verify `ChangePasswordInput` and `SetupPasswordInput` are accessible from the barrel

**Files to create/modify:**
- Modify: `features/auth/schemas/schemaFactory.ts`
- Modify: `features/auth/schemas/auth.schema.ts`
- Verify: `features/auth/schemas/index.ts` (may not need changes if using `export *`)

**Acceptance Criteria:**
- `changePasswordSchema` validates three fields with correct rules
- `currentPassword` has no strength validation (just required)
- `password` uses `passwordField` strength rules
- `confirmPassword` matches `password`
- `SetupPasswordInput` is an alias for `ResetPasswordInput`
- All types are exported and accessible from barrel

---

### Task Group 2: Activity Log Constants
**Dependencies:** None
**Commit scope:** Add PASSWORD_CHANGE and PASSWORD_SETUP constants

- [x] 2.0 Add activity log action constants for password security flows
  - [x] 2.1 Add `PASSWORD_CHANGE` and `PASSWORD_SETUP` to `ACTIVITY_ACTIONS` in `features/global/constants/activity-log.constants.ts`
    - `PASSWORD_CHANGE: 'PASSWORD_CHANGE'` -- for email/password users changing their password
    - `PASSWORD_SETUP: 'PASSWORD_SETUP'` -- for OAuth users setting up a password for the first time
    - Follow the existing naming convention (SCREAMING_SNAKE_CASE, value matches key)

**Files to modify:**
- Modify: `features/global/constants/activity-log.constants.ts`

**Acceptance Criteria:**
- Both constants exist in `ACTIVITY_ACTIONS`
- Values match keys as strings
- TypeScript `as const` assertion is preserved

---

### Task Group 3: Auth Success Messages
**Dependencies:** None
**Commit scope:** Add success/error message keys for new actions

- [x] 3.0 Add message constants for change-password and setup-password flows
  - [x] 3.1 Add to `AUTH_SUCCESS_MESSAGES` in `features/auth/constants/messages.ts`
    - `PASSWORD_CHANGE: 'auth.success.passwordChange'` -- success after changing password
    - `PASSWORD_SETUP: 'auth.success.passwordSetup'` -- success after setting up password as OAuth user

**Files to modify:**
- Modify: `features/auth/constants/messages.ts`

**Acceptance Criteria:**
- Both keys exist in `AUTH_SUCCESS_MESSAGES`
- Values follow the `auth.success.*` i18n key pattern

---

### Task Group 4: Server Actions
**Dependencies:** Task Groups 1, 2, 3
**Commit scope:** Two new server action files + barrel export update

- [x] 4.0 Create server actions for change-password and setup-password
  - [x] 4.1 Create `features/auth/actions/handle-change-password.action.ts`
    - `'use server'` directive at top
    - Export `handleChangePasswordAction(input: ChangePasswordInput)`
    - Wrap in `actionWrapper`
    - Steps inside actionWrapper:
      1. Validate input with `changePasswordSchema.validate(input)`
      2. Call `requireAuth()` to get `{ authUser, dbUser }`
      3. Reauthenticate: `supabase.auth.signInWithPassword({ email: authUser.email!, password: validatedData.currentPassword })`
      4. If reauthentication fails, `throw new Error(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS)`
      5. Update password: `supabase.auth.updateUser({ password: validatedData.password })`
      6. If update fails, `throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR)`
      7. Fire-and-forget activity log: `void insertActivityLog({ userId: dbUser.id, action: ACTIVITY_ACTIONS.PASSWORD_CHANGE, entityType: ENTITY_TYPES.USER, entityId: dbUser.id })`
      8. `revalidatePath('/profile/security')` (for locale variants, use the path pattern from spec)
      9. Return `formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_CHANGE, null)`
    - Follow the exact same import/structure pattern as `handle-reset-password.action.ts`
  - [x] 4.2 Create `features/auth/actions/handle-setup-password.action.ts`
    - `'use server'` directive at top
    - Export `handleSetupPasswordAction(input: SetupPasswordInput)`
    - Wrap in `actionWrapper`
    - Steps inside actionWrapper:
      1. Validate input with `resetPasswordSchema.validate(input)` (reuse reset schema, not a new one)
      2. Call `requireAuth()` to get `{ authUser, dbUser }`
      3. NO reauthentication step (OAuth user has no current password)
      4. Update password: `supabase.auth.updateUser({ password: validatedData.password })`
      5. If update fails, `throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR)`
      6. Fire-and-forget activity log with `ACTIVITY_ACTIONS.PASSWORD_SETUP`
      7. `revalidatePath('/profile/security')`
      8. Return `formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_SETUP, null)`
  - [x] 4.3 Update `features/auth/actions/index.ts` barrel export
    - Add: `export { handleChangePasswordAction } from '@/features/auth/actions/handle-change-password.action'`
    - Add: `export { handleSetupPasswordAction } from '@/features/auth/actions/handle-setup-password.action'`

**Files to create/modify:**
- Create: `features/auth/actions/handle-change-password.action.ts`
- Create: `features/auth/actions/handle-setup-password.action.ts`
- Modify: `features/auth/actions/index.ts`

**Acceptance Criteria:**
- Both actions use `actionWrapper` and return `ServerResponse`
- `handleChangePasswordAction` reauthenticates before updating
- `handleSetupPasswordAction` skips reauthentication
- Both log activity fire-and-forget
- Both call `revalidatePath`
- Both are exported from barrel

---

### Task Group 5: UI Components
**Dependencies:** Task Groups 1, 4
**Commit scope:** Three new client components + barrel export update

- [x] 5.0 Create security page client components
  - [x] 5.1 Create `features/auth/components/ChangePasswordForm.tsx`
    - `'use client'` directive
    - Follow the exact pattern of `PasswordResetForm.tsx`:
      - `yupResolver` with `createChangePasswordSchema()`
      - `useTranslations('auth.security.changePassword.form')`
      - `Form<ChangePasswordInput>` wrapper with `resolver`, `formAction={handleChangePasswordAction}`
      - No `successRedirect` (stay on page; form resets on success)
      - `resetOnSuccess={true}` so fields clear after successful change
    - Three `InputField` components:
      - `currentPassword`: type="password", LockIcon, label/placeholder/tooltip from i18n
      - `password`: type="password", LockIcon, label/placeholder/tooltip from i18n
      - `confirmPassword`: type="password", LockIcon, label/placeholder/tooltip from i18n
    - Import from `schemaFactory` (not `auth.schema`) for the resolver, matching `PasswordResetForm` pattern
  - [x] 5.2 Create `features/auth/components/SetupPasswordForm.tsx`
    - `'use client'` directive
    - Same pattern as `PasswordResetForm.tsx`
    - `useTranslations('auth.security.setupPassword.form')`
    - `Form<ResetPasswordInput>` (reuses `ResetPasswordInput` type) with `formAction={handleSetupPasswordAction}`
    - `resetOnSuccess={true}`
    - Two `InputField` components: `password`, `confirmPassword`
    - Use `createResetPasswordSchema()` from `schemaFactory` for the resolver
  - [x] 5.3 Create `features/auth/components/SecurityPageContent.tsx`
    - `'use client'` directive
    - Props: `{ hasPasswordIdentity: boolean }`
    - `useTranslations('auth.security')` for section title/description
    - Conditionally render:
      - If `hasPasswordIdentity` is true: render section title + description + `<ChangePasswordForm />`
      - If `hasPasswordIdentity` is false: render section title + description + `<SetupPasswordForm />`
    - Wrap in a container div with appropriate layout classes (follow existing profile page patterns)
  - [x] 5.4 Update `features/auth/components/index.ts` barrel export
    - Add exports for `ChangePasswordForm`, `SetupPasswordForm`, `SecurityPageContent`

**Files to create/modify:**
- Create: `features/auth/components/ChangePasswordForm.tsx`
- Create: `features/auth/components/SetupPasswordForm.tsx`
- Create: `features/auth/components/SecurityPageContent.tsx`
- Modify: `features/auth/components/index.ts`

**Acceptance Criteria:**
- Components follow the exact `PasswordResetForm` pattern (yupResolver, Form wrapper, InputField, useTranslations, LockIcon)
- `ChangePasswordForm` has three fields, `SetupPasswordForm` has two
- `SecurityPageContent` conditionally renders the correct form based on `hasPasswordIdentity`
- All components are exported from barrel
- No classes used -- only exported functions (functional components)

---

### Task Group 6: Page Wire-Up and i18n Keys
**Dependencies:** Task Group 5
**Commit scope:** Replace placeholder page + add all translation keys

- [x] 6.0 Wire up security page and add i18n translations
  - [x] 6.1 Update `app/[locale]/(private)/profile/security/page.tsx`
    - Remove `StoreComingSoon` import
    - Import `SecurityPageContent` from `@/features/auth/components`
    - Import `requireAuth` from `@/features/auth/utils`
    - In the async server component:
      1. Call `requireAuth()` to get `{ authUser }`
      2. Determine `hasPasswordIdentity`: `authUser.identities?.some(id => id.provider === 'email') ?? false`
      3. Render `<SecurityPageContent hasPasswordIdentity={hasPasswordIdentity} />`
    - Keep `getTranslations` for any page-level metadata if needed
  - [x] 6.2 Add Spanish i18n keys to `messages/es.json` under `auth.security`
    - Namespace structure:
    ```
    auth.security.title
    auth.security.changePassword.description
    auth.security.changePassword.form.fields.currentPassword.{label,placeholder,tooltip}
    auth.security.changePassword.form.fields.password.{label,placeholder,tooltip}
    auth.security.changePassword.form.fields.confirmPassword.{label,placeholder,tooltip}
    auth.security.changePassword.form.actions.submit
    auth.security.changePassword.form.messages.{success,loading}
    auth.security.setupPassword.description
    auth.security.setupPassword.form.fields.password.{label,placeholder,tooltip}
    auth.security.setupPassword.form.fields.confirmPassword.{label,placeholder,tooltip}
    auth.security.setupPassword.form.actions.submit
    auth.security.setupPassword.form.messages.{success,loading}
    ```
    - Follow the exact nesting pattern of `auth.resetPasswordUpdate.form`
  - [x] 6.3 Add English i18n keys to `messages/en.json` under `auth.security`
    - Same structure as 6.2, with English translations
  - [x] 6.4 Add success message translations to both `es.json` and `en.json`
    - Under `auth.success`:
      - `passwordChange`: "Contrasena cambiada exitosamente" / "Password changed successfully"
      - `passwordSetup`: "Contrasena configurada exitosamente. Ahora puedes iniciar sesion con tu email y contrasena." / "Password set up successfully. You can now log in with your email and password."

**Files to create/modify:**
- Modify: `app/[locale]/(private)/profile/security/page.tsx`
- Modify: `messages/es.json`
- Modify: `messages/en.json`

**Acceptance Criteria:**
- Security page renders the correct form based on user identity detection
- No `StoreComingSoon` placeholder remains on the security page
- Identity detection happens server-side (no client-side flicker)
- All form labels, placeholders, tooltips, button text, and messages have translations in both languages
- i18n key nesting follows the established `auth.resetPasswordUpdate.form` pattern

---

### Task Group 7: Tests
**Dependencies:** Task Groups 1-6
**Commit scope:** 6-8 focused tests covering new schemas, actions, and components

- [x] 7.0 Write focused tests for the profile security feature
  - [x] 7.1 Write 2-3 schema validation tests in `__tests__/features/auth/schemas/change-password-schema.test.ts`
    - Test that `changePasswordSchema` rejects empty `currentPassword`
    - Test that `changePasswordSchema` rejects weak `password` (no uppercase or no number)
    - Test that `changePasswordSchema` rejects mismatched `confirmPassword`
    - Test that valid input passes validation
    - Max 3 tests -- skip exhaustive edge cases
  - [x] 7.2 Write 2-3 action tests in `__tests__/features/auth/actions/security-actions.test.ts`
    - Test `handleChangePasswordAction` returns error on invalid input (schema validation failure)
    - Test `handleSetupPasswordAction` returns error on invalid input (schema validation failure)
    - Test that both actions call `actionWrapper` correctly (mock dependencies, verify the wrapper pattern)
    - Max 3 tests -- skip integration-level Supabase mocking; focus on validation and wrapper behavior
  - [x] 7.3 Write 2-3 component render tests in `__tests__/features/auth/components/security-components.test.tsx`
    - Test that `SecurityPageContent` renders `ChangePasswordForm` when `hasPasswordIdentity={true}`
    - Test that `SecurityPageContent` renders `SetupPasswordForm` when `hasPasswordIdentity={false}`
    - Test that `ChangePasswordForm` renders three input fields (currentPassword, password, confirmPassword)
    - Max 3 tests -- skip form submission behavior (covered by the Form wrapper's own tests)
  - [x] 7.4 Run only the feature-specific tests
    - Run: `bun test __tests__/features/auth/schemas/change-password-schema.test.ts __tests__/features/auth/actions/security-actions.test.ts __tests__/features/auth/components/security-components.test.tsx`
    - Do NOT run the entire test suite
    - Verify all 6-8 tests pass

**Files to create:**
- Create: `__tests__/features/auth/schemas/change-password-schema.test.ts`
- Create: `__tests__/features/auth/actions/security-actions.test.ts`
- Create: `__tests__/features/auth/components/security-components.test.tsx`

**Acceptance Criteria:**
- 6-8 total tests across 3 files
- All tests pass when run individually
- Schema tests verify critical validation rules
- Action tests verify input validation through the wrapper
- Component tests verify conditional rendering logic
- No tests require real Supabase connection (all mocked)

---

## Execution Order

Recommended implementation sequence (groups 1-3 can be done in parallel):

1. **Task Group 1** -- Validation Schemas (no dependencies)
2. **Task Group 2** -- Activity Log Constants (no dependencies)
3. **Task Group 3** -- Auth Success Messages (no dependencies)
4. **Task Group 4** -- Server Actions (depends on 1, 2, 3)
5. **Task Group 5** -- UI Components (depends on 1, 4)
6. **Task Group 6** -- Page Wire-Up and i18n (depends on 5)
7. **Task Group 7** -- Tests (depends on all above)

Each group corresponds to one atomic commit for senior review.
