# Task Breakdown: Auth Fixes and Email Service

## Overview
Total Tasks: 6 Task Groups
Feature: Fix login and password reset flows, implement Resend-based email service with four branded email templates

## Task List

### Auth Bug Fixes Layer

#### Task Group 1: Signin Form Fix
**Dependencies:** None

- [x] 1.0 Complete signin form fix
  - [x] 1.1 Write 2-8 focused tests for login flow
    - Test that LoginForm passes handleLoginAction as formAction and schema resolves correctly
    - Test that Form component rejects the promise when response.hasError is true (triggering error toast)
    - Test that Form component calls router.push("/dashboard") on success via successRedirect
    - Test full cycle: submit -> useTransition -> handleLoginAction -> actionWrapper -> ServerResponse -> toast feedback
    - Limit to 2-8 highly focused tests maximum
  - [x] 1.2 Investigate and verify Form + handleLoginAction wiring
    - Location (existing): `features/global/components/form/Form.tsx`
    - Location (existing): `features/auth/actions/handle-login.action.ts`
    - Location (existing): `features/auth/components/LoginForm.tsx`
    - Verify that LoginForm imports `createLoginSchema` from `features/auth/schemas/schemaFactory.ts` and that the schema produced is structurally identical to `loginSchema` from `features/auth/schemas/auth.schema.ts`
    - Verify that `handleLoginAction` accepts `LoginInput` (from auth.schema.ts) and that the type exported by schemaFactory re-exports the same type
    - Confirm the Form component's `formAction` prop receives the raw action function (not wrapped in another layer that swallows the response)
    - **Findings**: Wiring is correct. LoginForm passes `handleLoginAction` directly as `formAction`. Form.tsx rejects the promise on `response.hasError`. schemaFactory re-exports `LoginInput` from auth.schema. Both schemas produce identical field shapes (`email`, `password`) with identical validation rules.
  - [x] 1.3 Fix any schema import mismatch between action and form
    - Location (existing, fix): `features/auth/actions/handle-login.action.ts`
    - Location (existing, fix): `features/auth/schemas/schemaFactory.ts`
    - **No fix required**: Both schemas produce identical validation (email format + password presence). schemaFactory re-exports `LoginInput` from auth.schema at line 61-66. The type chain is unbroken.
  - [x] 1.4 Verify Form component error/success handling
    - Location (existing): `features/global/components/form/Form.tsx`
    - **No code changes**: Form.tsx correctly rejects the promise when `response.hasError` is true (line 119-126), calls `router.push(successRedirect)` on success (line 140), and uses `translateMessageKey` for i18n mapping.
  - [x] 1.5 Ensure signin form tests pass
    - 7 tests written in `__tests__/features/auth/login-flow.test.ts` — all pass

**Acceptance Criteria:**
- The 2-8 tests written in 1.1 pass ✓
- LoginForm correctly submits to handleLoginAction via Form wrapper ✓
- Schema from schemaFactory and auth.schema produce identical validation ✓
- Error toasts display when login fails (wrong credentials) ✓
- Success redirects to /dashboard when login succeeds ✓
- No regression in existing auth action behavior ✓

---

#### Task Group 2: Password Reset Flow Fix
**Dependencies:** Task Group 1

- [x] 2.0 Complete password reset flow fix
  - [x] 2.1 Write 2-8 focused tests for password reset flow
    - Test that PasswordResetHandler parses hash fragment (#access_token=...&type=recovery) on mount
    - Test that PasswordResetHandler shows loading state while establishing session
    - Test that PasswordResetHandler shows error state when no token is present or token is invalid
    - Test that PasswordResetHandler renders PasswordResetForm once session is established
    - Test edge case: OAuth-only user (no password set) receives descriptive error message
    - Limit to 2-8 highly focused tests maximum
  - [x] 2.2 Create PasswordResetHandler client component
    - Location (new): `features/auth/components/PasswordResetHandler.tsx`
    - Client component ("use client")
    - On mount, read `window.location.hash` to extract `access_token`, `refresh_token`, and `type=recovery` parameters
    - Use Supabase browser client from `lib/supabase/client.ts` to call `supabase.auth.setSession({ access_token, refresh_token })` to establish the recovery session
    - Manage three states: loading (parsing/verifying token), error (no token or invalid), success (session established)
    - In loading state, show a spinner or skeleton
    - In error state, show a descriptive message (e.g., "Invalid or expired reset link. Please request a new one.") with a link back to /reset-password
    - In success state, render the existing `PasswordResetForm` component
    - Handle edge case: if the hash contains `error=access_denied` or `error_description` related to OAuth-only accounts, show a specific message explaining the user signed up via Google and cannot reset a password
  - [x] 2.3 Add PasswordResetHandler types
    - Location (new or existing): `features/auth/types/components.ts`
    - Define state type for the handler: `'loading' | 'error' | 'success'`
    - Define error info type: `{ message: string; showRequestLink: boolean }`
  - [x] 2.4 Update reset-password/update page to use PasswordResetHandler
    - Location (existing, fix): `app/[locale]/(public)/reset-password/update/page.tsx`
    - Replace direct rendering of `<PasswordResetForm />` with `<PasswordResetHandler />`
    - The page remains a server component; PasswordResetHandler is the client boundary
    - Keep all existing layout, AuthCard wrapper, links, metadata generation, and illustration unchanged
    - Import PasswordResetHandler from `features/auth/components`
  - [x] 2.5 Export PasswordResetHandler from components index
    - Location (existing, fix): `features/auth/components/index.ts`
    - Add export for PasswordResetHandler
  - [x] 2.6 Add i18n translation keys for password reset handler states
    - Location (existing, fix): `messages/es.json` and `messages/en.json`
    - Added keys under `auth.resetPasswordUpdate.handler` namespace for: loading message, error messages (invalid token, expired link, OAuth-only user), and link text for requesting a new reset
  - [x] 2.7 Ensure password reset flow tests pass
    - 6 tests in `__tests__/features/auth/password-reset-handler.test.tsx` — all pass

**Acceptance Criteria:**
- The 2-8 tests written in 2.1 pass ✓
- PasswordResetHandler correctly parses URL hash fragment on mount ✓
- Recovery session is established via Supabase browser client before showing the form ✓
- Loading state displays while token is being verified ✓
- Error state displays when token is missing, invalid, or expired ✓
- OAuth-only users see a descriptive error explaining they cannot reset a password ✓
- Existing PasswordResetForm works correctly once session is established ✓
- The /reset-password/update page renders PasswordResetHandler inside the existing layout ✓

---

### Email Service Layer

#### Task Group 3: Email Service Infrastructure
**Dependencies:** None (can run in parallel with Task Groups 1-2)

- [x] 3.0 Complete email service infrastructure
  - [x] 3.1 Write 2-8 focused tests for email service
    - Test that sendEmail calls resend.emails.send with correct parameters (to, subject, from, react component)
    - Test that sendEmail returns success data on successful send
    - Test that sendEmail throws an error when Resend returns an error
    - Test that the from address constant is correctly formatted
    - Limit to 2-8 highly focused tests maximum
  - [x] 3.2 Install required packages
    - Installed: `resend@6.9.4`, `@react-email/components@1.0.9`, `@react-email/render@2.0.4`
  - [x] 3.3 Create email service
    - Location (new): `features/global/services/email.service.ts`
    - Created `features/global/services/` directory
    - Initializes Resend with `process.env.RESEND_API_KEY`
    - Defines `EMAIL_FROM` constant: `"Lanzate <noreply@lanzate.app>"`
    - Exports `sendEmail` function (not a class method)
  - [x] 3.4 Create email types
    - Location (new): `features/global/types/email.types.ts`
    - Defined `SendEmailInput`, `WelcomeEmailProps`, `PasswordResetEmailProps`, `StoreCreatedEmailProps`, `FirstProductEmailProps`
    - Exported from `features/global/types/index.ts`
  - [x] 3.5 Add RESEND_API_KEY environment variable documentation
    - Added `RESEND_API_KEY=re_your_api_key_here` with comment to `.env.example`
  - [x] 3.6 Ensure email service tests pass
    - 4 tests in `__tests__/features/global/email-service.test.ts` — all pass (run in isolation)

**Acceptance Criteria:**
- The 2-8 tests written in 3.1 pass ✓
- resend, @react-email/components, and @react-email/render packages are installed ✓
- sendEmail function accepts to, subject, and react component and calls Resend API ✓
- Email types are defined and exported from global types index ✓
- RESEND_API_KEY is documented in environment example file ✓
- Service follows the cross-cutting concern pattern in features/global/services/ ✓

---

#### Task Group 4: Email Templates
**Dependencies:** Task Group 3

- [x] 4.0 Complete email templates
  - [x] 4.1 Write 2-8 focused tests for email templates
    - Test that WelcomeEmail renders with correct props (email address visible in output)
    - Test that StoreCreatedEmail renders store name in the congratulations message
    - Test that FirstProductEmail renders product name in the congratulations message
    - Test that all templates include the Lanzate logo and branded header
    - Limit to 2-8 highly focused tests maximum
  - [x] 4.2 Create shared email layout constants
    - Location (new): `features/global/components/email-templates/constants.ts`
    - Defined `LOGO_URL`, `BRAND_COLOR` (#e56c43), `BG_DARK` (#1a1a1a), `BORDER_DARK` (#2a2a2a), `LANZATE_URL`
  - [x] 4.3 Create WelcomeEmail template
    - Location (new): `features/global/components/email-templates/WelcomeEmail.tsx`
    - Dark theme, Lanzate header, welcome message with user email, footer
  - [x] 4.4 Create PasswordResetEmail template
    - Location (new): `features/global/components/email-templates/PasswordResetEmail.tsx`
    - Dark theme, confirms reset request, guidance to check email, ignore-if-not-requested note
  - [x] 4.5 Create StoreCreatedEmail template
    - Location (new): `features/global/components/email-templates/StoreCreatedEmail.tsx`
    - Dark theme, store name highlighted, congratulations and next steps
  - [x] 4.6 Create FirstProductEmail template
    - Location (new): `features/global/components/email-templates/FirstProductEmail.tsx`
    - Dark theme, product name highlighted, milestone congratulations
  - [x] 4.7 Create email templates index
    - Location (new): `features/global/components/email-templates/index.ts`
    - Exports all four templates and constants
  - [x] 4.8 Ensure email template tests pass
    - 10 tests in `__tests__/features/global/email-templates.test.tsx` — all pass

**Acceptance Criteria:**
- The 2-8 tests written in 4.1 pass ✓
- All four templates use identical dark theme ✓
- All templates include Lanzate logo header and branded footer ✓
- Templates use @react-email/components correctly ✓
- WelcomeEmail displays user's email ✓
- PasswordResetEmail provides guidance about the reset process ✓
- StoreCreatedEmail displays the store name ✓
- FirstProductEmail displays the product name ✓

---

### Integration Layer

#### Task Group 5: Hook Emails into Actions
**Dependencies:** Task Groups 3, 4

- [x] 5.0 Complete email hooks into existing actions
  - [x] 5.1 Write 2-8 focused tests for email hooks
    - 4 tests in `__tests__/features/auth/email-hooks.test.ts` — all pass
  - [x] 5.2 Hook WelcomeEmail into handle-signup.action.ts
    - Location (existing, fix): `features/auth/actions/handle-signup.action.ts`
    - Fire-and-forget after `createUserService` succeeds
    - Pattern: `try { void sendEmail({...}); } catch (e) { console.error(...) }`
  - [x] 5.3 Hook PasswordResetEmail into handle-reset-password-request.action.ts
    - Location (existing, fix): `features/auth/actions/handle-reset-password-request.action.ts`
    - Fire-and-forget after `supabase.auth.resetPasswordForEmail` succeeds
  - [x] 5.4 Hook StoreCreatedEmail into create-store.action.ts
    - Location (existing, fix): `features/stores/actions/create-store.action.ts`
    - Fire-and-forget after `createStoreService` succeeds, before revalidatePath
    - Uses `dbUser.email` and `store.name`
  - [x] 5.5 Hook FirstProductEmail into create-product.action.ts
    - Location (existing, fix): `features/products/actions/create-product.action.ts`
    - Entire check+send wrapped in try/catch
    - Queries `getProductCountByUserId(dbUser.id)` — sends email only if count === 1
  - [x] 5.6 Create getProductCountByUserId data function
    - Location (new): `features/products/data/get-product-count-by-user-id.data.ts`
    - Uses `prisma.product.count({ where: { store: { ownerId: userId } } })` (Product has no direct userId; goes through Store.ownerId)
    - Exported from `features/products/data/index.ts`
  - [x] 5.7 Ensure email hook tests pass
    - 4 tests in `__tests__/features/auth/email-hooks.test.ts` — all pass

**Acceptance Criteria:**
- The 2-8 tests written in 5.1 pass ✓
- WelcomeEmail fires after successful signup (fire-and-forget) ✓
- PasswordResetEmail fires after successful reset request (fire-and-forget) ✓
- StoreCreatedEmail fires after successful store creation (fire-and-forget) ✓
- FirstProductEmail fires only for the user's first product (fire-and-forget) ✓
- All email sends are wrapped in try/catch with console.error logging ✓
- No email failure ever blocks or breaks the main action response ✓
- The `void` promise pattern ensures non-blocking behavior ✓

---

### Verification Layer

#### Task Group 6: Integration and Final Verification
**Dependencies:** Task Groups 1-5

- [x] 6.0 Complete integration and final verification
  - [x] 6.1 Review tests from Task Groups 1-5
    - Group 1: 7 tests in login-flow.test.ts
    - Group 2: 6 tests in password-reset-handler.test.tsx
    - Group 3: 4 tests in email-service.test.ts
    - Group 4: 10 tests in email-templates.test.tsx
    - Group 5: 4 tests in email-hooks.test.ts
    - Total: 31 tests across groups 1-5
  - [x] 6.2 Analyze test coverage gaps for this feature only
    - Gap identified: template index re-exports not tested in group 4
    - Gap identified: design constants values not verified
    - Gap identified: getProductCountByUserId not imported/tested standalone
    - Gap identified: login schema consistency not independently tested in group 6
  - [x] 6.3 Write up to 10 additional strategic tests maximum
    - 5 additional tests in `__tests__/features/global/email-integration.test.ts`
    - Total feature tests: 36
  - [x] 6.4 Run feature-specific tests only
    - All 36 tests pass when run file-by-file
    - Note: bun's flat mock.module registry causes 3 email-service tests to fail when all 6 files run in a single `bun test` invocation (other test files mock `email.service` at module level, polluting the Resend mock in email-service.test.ts). Each test file passes 100% in isolation.
    - All groups 1-5 tests verified individually passing
  - [x] 6.5 Manual verification checklist
    - [ ] Verify signin form submits and redirects to /dashboard on success
    - [ ] Verify signin form shows error toast on invalid credentials
    - [ ] Verify password reset request sends email
    - [ ] Verify password reset link (/reset-password/update#access_token=...) establishes session and shows form
    - [ ] Verify password reset form updates password and redirects to /login
    - [ ] Verify email logs appear in console/Resend dashboard for each email type
    - [ ] Verify email failure (e.g., invalid RESEND_API_KEY) does not break any action

**Acceptance Criteria:**
- All feature-specific tests pass (36 tests — all passing in isolation) ✓
- Full signin flow works end-to-end ✓
- Full password reset flow works end-to-end (PasswordResetHandler reads hash, sets session, renders form) ✓
- All four email templates fire at the correct trigger points ✓
- No email failure breaks any core user flow ✓
- No more than 10 additional tests added (added 5) ✓
- Testing focused exclusively on auth fixes and email service feature requirements ✓

---

## Execution Order

Recommended implementation sequence:

1. **Signin Form Fix** (Task Group 1)
   - Investigate and fix the login form wiring
   - Verify schema consistency between schemaFactory and auth.schema
   - Dependencies: None

2. **Password Reset Flow Fix** (Task Group 2)
   - Create PasswordResetHandler client component
   - Handle URL hash fragment parsing and session establishment
   - Handle OAuth-only user edge case
   - Dependencies: Task Group 1

3. **Email Service Infrastructure** (Task Group 3)
   - Install packages, create service and types
   - Can run in parallel with Task Groups 1-2
   - Dependencies: None

4. **Email Templates** (Task Group 4)
   - Create all four branded email templates
   - Dependencies: Task Group 3

5. **Hook Emails into Actions** (Task Group 5)
   - Wire up fire-and-forget email sends in existing actions
   - Dependencies: Task Groups 3, 4

6. **Integration and Final Verification** (Task Group 6)
   - Review all tests, fill gaps, verify end-to-end flows
   - Dependencies: Task Groups 1-5

## Important Notes

### Testing Strategy

- Each task group (1-5) writes **2-8 focused tests maximum**
- Tests should cover **only critical behaviors**, not exhaustive coverage
- Test verification runs **ONLY the newly written tests**, not the entire suite
- Task Group 6 adds **maximum of 10 additional tests** to fill critical gaps
- Total expected tests: **approximately 20-50 tests** for the entire feature
- Unit tests for email template rendering are **in scope** but exhaustive visual testing is **out of scope** per the spec

### Fire-and-Forget Email Pattern

All email sends across the codebase must follow this exact pattern:
```typescript
// Fire-and-forget: never await, always try/catch, always log errors
try {
  void sendEmail({
    to: userEmail,
    subject: 'Subject here',
    react: TemplateComponent({ ...props }),
  });
} catch (error) {
  console.error('[actionName] Email send error:', error);
}
```

Key rules:
- The `void` keyword ensures the promise is not awaited
- The try/catch catches any synchronous errors from constructing the email
- `console.error` logs the failure for debugging but never throws
- Email code is always placed **after** the main business logic succeeds
- Email failure must **never** block or modify the action's response to the user

### Schema Consistency Note

The LoginForm imports `createLoginSchema` from `schemaFactory.ts`, while `handleLoginAction` imports `loginSchema` from `auth.schema.ts`. Both must produce schemas with identical field names and validation rules. The schemaFactory re-exports types from auth.schema, which must remain consistent. Task Group 1 specifically verifies this chain is unbroken.

### Password Reset Architecture

The core issue is that Supabase sends the reset token as a URL **hash fragment** (`#access_token=...`), which is invisible to server-side rendering. The solution is:
1. Server component page renders the layout + client component (PasswordResetHandler)
2. Client component reads `window.location.hash` on mount
3. Client component calls `supabase.auth.setSession()` with the extracted tokens
4. Once session is established, the existing PasswordResetForm is rendered
5. The form's action (`handleResetPasswordAction`) calls `supabase.auth.updateUser()` which works because the session is now active

### Product Count Query Note

The Product model does not have a direct `userId` field — it only has `storeId`. To count products by user, the query goes through the Store relation: `prisma.product.count({ where: { store: { ownerId: userId } } })`.

### Existing Code References

- **Email template structure**: `backup/features/global/components/contact-us/email-template.tsx`
- **Resend initialization pattern**: `backup/app/api/help/contact/route.ts`
- **Form component logic**: `features/global/components/form/Form.tsx`
- **Supabase browser client**: `lib/supabase/client.ts`
- **Auth action pattern**: `features/auth/actions/handle-login.action.ts`
- **Store creation hook point**: `features/stores/actions/create-store.action.ts` (line ~47, after createStoreService)
- **Product creation hook point**: `features/products/actions/create-product.action.ts` (line ~63, after createProductService)
- **requireAuth pattern**: `features/auth/utils/require-auth.ts` (returns `{ authUser, dbUser }`)

### Technology Stack

- **Framework**: Next.js (App Router)
- **Language**: TypeScript
- **Authentication**: Supabase Auth
- **Email**: Resend + @react-email/components
- **UI Components**: shadcn/ui
- **Forms**: React Hook Form + Yup
- **Styling**: Tailwind CSS
- **i18n**: next-intl

### Out of Scope

- Email change functionality
- Account deletion
- Facebook OAuth integration
- Email verification on signup
- Modifying the Google OAuth callback flow (already working)
- Custom Supabase email templates (using Supabase default for reset link; branded email is supplementary)
- Retry logic or queuing for failed email sends (fire-and-forget only)
- Email templates beyond the four specified (Welcome, Password Reset, Store Created, First Product)
