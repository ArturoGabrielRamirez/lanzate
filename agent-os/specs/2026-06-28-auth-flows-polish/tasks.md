# Task Breakdown: Auth Flows Polish

## Overview
Total Tasks: 36

## Task List

### Email-Confirmed Page

#### Task Group 1: Page Relocation & Theme Token Replacement
**Dependencies:** None

- [ ] 1.0 Complete email-confirmed page layout and theme fixes
  - [ ] 1.1 Write 2 focused tests for EmailConfirmedHandler rendering
    - Test 1: renders error state when no `message` query param is present (checks `role="alert"` and destructive icon container)
    - Test 2: renders `first` state when message contains "other email" (checks primary icon and heading text from mocked translations)
    - Mock `next/navigation` (`useSearchParams`), `next-intl` (`useTranslations`), and `@/i18n/navigation` (`Link`)
    - Place test in `__tests__/features/auth/components/email-confirmed-handler.test.tsx`
  - [ ] 1.2 Delete `app/[locale]/auth/email-confirmed/page.tsx`
    - This standalone page outside any route group is being replaced
  - [ ] 1.3 Create `app/[locale]/(public)/auth/email-confirmed/page.tsx`
    - Add `export const dynamic = 'force-dynamic'` because query params (`message`, `requestId`) vary per request
    - Import and render `EmailConfirmedHandler` wrapped inside `AuthCard` — same pattern as `app/[locale]/(public)/reset-password/update/page.tsx`
    - Remove any `min-h-screen bg-black` container that was previously wrapping the handler in the old page
    - URL path `/auth/email-confirmed` remains unchanged so Supabase redirect URLs stay valid
  - [ ] 1.4 Replace hardcoded hex colors in `features/auth/components/EmailConfirmedHandler.tsx`
    - `bg-red-900/30` → `bg-destructive/20`; `text-red-400` → `text-destructive` (error state icon wrapper and text)
    - `bg-[#e56c43]/20` → `bg-primary/20`; `text-[#e56c43]` → `text-primary` (first-state icon wrapper, link, and accent text)
    - `bg-[#1a1a1a]`, `bg-black` → `bg-card` if any remain in the handler (may already be on the old page wrapper)
    - `text-white` → `text-foreground`; `text-[#999]` → `text-muted-foreground`; `text-[#666]` → `text-muted-foreground`
    - `bg-green-900/30` → `bg-success/20`; `text-green-400` → check existing codebase usage first — use `text-green-600` if no `text-success` semantic token exists
    - Do not change any component logic — only Tailwind class values
  - [ ] 1.5 Ensure email-confirmed handler tests pass
    - Run ONLY the 2 tests written in 1.1
    - Verify the destructive and primary token classes appear in rendered output
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2 tests written in 1.1 pass
- `/auth/email-confirmed` URL still resolves correctly under the `(public)` route group
- Page inherits the standard public header/footer layout
- `EmailConfirmedHandler` renders with `bg-destructive/20`, `bg-primary/20`, `text-muted-foreground`, and `text-foreground` — no hardcoded hex values remain
- `export const dynamic = 'force-dynamic'` is present on the new page

---

### Security Page Refactor

#### Task Group 2: SecurityPageContent Server/View Split & Test Fix
**Dependencies:** None

- [x] 2.0 Complete SecurityPageContent component refactor and fix failing tests
  - [x] 2.1 Add `SecurityPageViewProps` type to `features/auth/types/components.ts`
    - Type: `{ hasPasswordIdentity: boolean }`
    - Add JSDoc comment following existing patterns in that file
  - [x] 2.2 Create `features/auth/components/SecurityPageView.tsx`
    - Non-async function component (no `"use client"` directive — it only renders `ChangePasswordForm` or `SetupPasswordForm` which are already client components)
    - Accept `SecurityPageViewProps` prop imported from `@/features/auth/types/components`
    - Contain the heading (`h2`), description (`p`), and conditional form rendering that currently lives in `SecurityPageContent`
    - Use `useTranslations("auth.security")` for `title`, `changePassword.description`, and `setupPassword.description` — this requires `"use client"` since `useTranslations` is a client hook; add the directive
    - Reuse the exact JSX structure currently inside `SecurityPageContent`: `div.space-y-6` → heading block → `div.max-w-md` → form
  - [x] 2.3 Update `features/auth/components/SecurityPageContent.tsx`
    - Keep it as the async server component that calls `requireAuth()` and `getTranslations`
    - Remove the heading/description/form JSX that moves to `SecurityPageView`
    - After computing `hasPasswordIdentity`, render `<SecurityPageView hasPasswordIdentity={hasPasswordIdentity} />`
    - Remove the `getTranslations` call since translations move to `SecurityPageView`
  - [x] 2.4 Export `SecurityPageView` from `features/auth/components/index.ts`
    - Add export line following the same pattern as existing entries in that file
  - [x] 2.5 Fix `__tests__/features/auth/components/security-components.test.tsx`
    - Change the import from `SecurityPageContent` to `SecurityPageView` (from `@/features/auth/components/SecurityPageView`)
    - Update the `describe` block label from `'SecurityPageContent'` to `'SecurityPageView'`
    - All three test cases already use `hasPasswordIdentity` prop — no further changes to test logic needed
    - Existing mocks for `next/navigation`, `next-intl`, `sonner`, and the two action files remain unchanged
  - [x] 2.6 Ensure security component tests pass
    - Run ONLY the 3 tests in `__tests__/features/auth/components/security-components.test.tsx`
    - All 3 should now pass after the import and describe label fix
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- All 3 tests in `security-components.test.tsx` pass (the 2 that were failing are now fixed)
- `SecurityPageView` renders correctly for both `hasPasswordIdentity: true` and `false`
- `SecurityPageContent` remains an async server component and calls `requireAuth()` unchanged
- `SecurityPageViewProps` is defined in `features/auth/types/components.ts`
- `SecurityPageView` is exported from `features/auth/components/index.ts`

---

### Signup Flow

#### Task Group 3: Signup Confirmation Page & SignupForm Redirect
**Dependencies:** None

- [x] 3.0 Complete signup confirmation page and form redirect
  - [x] 3.1 Write 2 focused tests for the signup confirmation page
    - Test 1: page renders a heading that matches the `title` i18n key mock value
    - Test 2: page renders a back-to-login link pointing to `/login`
    - Mock `next-intl/server` (`getTranslations`) with a simple key→value lookup returning the key as the value
    - Mock `@/i18n/navigation` (`Link`) to render a plain anchor
    - Place test in `__tests__/app/signup/confirmation.test.tsx`
  - [x] 3.2 Add i18n keys for signup confirmation in `messages/en.json`
    - Add under `auth.signup.confirmation.page`: `title`, `description`
    - Add under `auth.signup.confirmation`: `title`, `description`, `instructions`, `note.title`, `note.message`, `actions.backToLogin`, `links.needHelp`, `links.helpLink`
    - Follow the content and tone of `auth.resetPassword.confirmation` but reword for the signup email confirmation context (e.g., "Check your inbox — confirm your email to continue")
  - [x] 3.3 Add matching i18n keys for signup confirmation in `messages/es.json`
    - Mirror the same key structure added in 3.2 with Spanish translations
  - [x] 3.4 Create `app/[locale]/(public)/signup/confirmation/page.tsx`
    - Copy the structure of `app/[locale]/(public)/reset-password/confirmation/page.tsx` exactly
    - Replace `CheckCircle2Icon` with `MailIcon` from `lucide-react`
    - Replace all `getTranslations('auth.resetPassword.confirmation...')` calls with `getTranslations('auth.signup.confirmation...')`
    - Replace all `t("...")` key references with the new `auth.signup.confirmation` keys added in 3.2
    - Keep `generateMetadata`, `Container`, `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Button`, and `Link` imports unchanged
    - Keep `robots: { index: false, follow: false }` in metadata
    - Keep the `cursor-not-allowed` placeholder for the help link (same as reset-password/confirmation)
  - [x] 3.5 Update `features/auth/components/SignupForm.tsx`
    - Add `successRedirect="/signup/confirmation"` prop to the `Form` wrapper
    - Remove any existing inline success warning or message text rendered under the form if present
    - No other changes to schema, fields, or action
  - [x] 3.6 Ensure signup confirmation page tests pass
    - Run ONLY the 2 tests written in 3.1
    - Verify heading and back-to-login link render correctly
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2 tests written in 3.1 pass
- `/signup/confirmation` route exists under `(public)` route group and renders with header/footer
- Page uses `MailIcon`, matches the layout pattern of `reset-password/confirmation`
- `generateMetadata` uses `auth.signup.confirmation.page` namespace
- i18n keys exist in both `messages/en.json` and `messages/es.json`
- Successful signup navigates to `/signup/confirmation` instead of staying on the signup page

---

### Login Page Resend Flow

#### Task Group 4: Resend Signup Confirmation Action & LoginForm Conditional UI
**Dependencies:** Task Group 3 i18n keys (shares message files)

- [ ] 4.0 Complete resend signup confirmation action and login form conditional UI
  - [ ] 4.1 Write 3 focused tests for the resend action and LoginForm resend button
    - Test 1 (action): `handleResendSignupConfirmationAction` returns success when `supabase.auth.resend` resolves without error
    - Test 2 (action): returns a rate-limit error response (`AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED`) when Supabase returns a 429 status
    - Test 3 (LoginForm): resend button is not visible on initial render
    - Place action tests in `__tests__/features/auth/actions/resend-signup-confirmation.test.ts`
    - Place LoginForm test in `__tests__/features/auth/components/login-form.test.tsx`
    - Mock `@/lib/supabase/server` (`createClient`) and `@/features/auth/utils` for action tests
  - [ ] 4.2 Add `RESEND_SIGNUP_CONFIRMATION` to `AUTH_SUCCESS_MESSAGES` in `features/auth/constants/messages.ts`
    - Key: `RESEND_SIGNUP_CONFIRMATION: 'auth.success.resendSignupConfirmation'`
    - Add after `EMAIL_CHANGE_RESENT` to keep the email-related messages grouped
  - [ ] 4.3 Create `features/auth/actions/handle-resend-signup-confirmation.action.ts`
    - Mark with `'use server'`
    - Accept `{ email: string }` as input
    - Validate with a simple Yup object schema (`email: yup.string().email().required()`)
    - Wrap logic in `actionWrapper`; call `createClient()` then `supabase.auth.resend({ type: 'signup', email })`
    - On 429 status: return `formatError(AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED, null)` (no seconds extraction needed — signup resend has no UI countdown)
    - On other Supabase error: `throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR)`
    - On success: return `formatSuccess(AUTH_SUCCESS_MESSAGES.RESEND_SIGNUP_CONFIRMATION, null)`
    - Follow the same file structure and JSDoc comment pattern as `handle-resend-email-change.action.ts`
  - [ ] 4.4 Add i18n keys for resend UI in `messages/en.json`
    - `auth.login.resendConfirmation.button` — label for the resend button (e.g., "Resend confirmation email")
    - `auth.login.resendConfirmation.sending` — label during pending state (e.g., "Sending...")
    - `auth.success.resendSignupConfirmation` — success toast message (e.g., "Confirmation email sent. Check your inbox.")
  - [ ] 4.5 Add matching i18n keys in `messages/es.json`
    - Mirror the 3 keys added in 4.4 with Spanish translations
  - [ ] 4.6 Update `features/auth/components/LoginForm.tsx`
    - Add `useState` for `showResend: boolean` (initially `false`) and `pendingEmail: string` (initially `''`)
    - Add `useTranslations("auth.login.resendConfirmation")` for resend button labels
    - Replace the direct `formAction={handleLoginAction}` with an inline async wrapper function that:
      1. Calls `handleLoginAction(data)` and captures the `ServerResponse`
      2. If `result.message === AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED`, sets `showResend(true)` and `setPendingEmail(data.email)`
      3. Otherwise resets both: `setShowResend(false)`, `setPendingEmail('')`
      4. Returns the result so the `Form` wrapper's built-in error/success handling proceeds as normal
    - When `showResend` is true, render a `Button` with `variant="link"` beneath the `Form` that:
      1. Calls `handleResendSignupConfirmationAction({ email: pendingEmail })` in a `useTransition`
      2. Shows a `toast.success` on success or `toast.error` on error using the i18n keys
    - Import `AUTH_ERROR_MESSAGES` from `@/features/auth/constants`
    - Import `handleResendSignupConfirmationAction` from `@/features/auth/actions/handle-resend-signup-confirmation.action`
    - The resend button must be hidden on initial render and after any outcome other than `EMAIL_NOT_CONFIRMED`
  - [ ] 4.7 Ensure resend action and login form tests pass
    - Run ONLY the 3 tests written in 4.1
    - Verify success response structure, rate-limit error response, and initial hidden state of resend button
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 3 tests written in 4.1 pass
- `handleResendSignupConfirmationAction` follows `actionWrapper` + `formatSuccess`/`formatError` pattern
- `RESEND_SIGNUP_CONFIRMATION` exists in `AUTH_SUCCESS_MESSAGES`
- Resend button is not rendered until the `email_not_confirmed` error occurs on login
- Resend button disappears after any other login outcome (success, different error)
- i18n keys exist in both `messages/en.json` and `messages/es.json`

---

### Testing

#### Task Group 5: Test Review & Gap Analysis
**Dependencies:** Task Groups 1-4

- [ ] 5.0 Review existing feature tests and fill critical gaps only
  - [ ] 5.1 Review tests from Task Groups 1-4
    - Review the 2 tests from Group 1 (email-confirmed handler states)
    - Review the 3 tests from Group 2 (SecurityPageView, already fixed)
    - Review the 2 tests from Group 3 (signup confirmation page)
    - Review the 3 tests from Group 4 (resend action + login form)
    - Total existing tests: 10 tests
  - [ ] 5.2 Analyze coverage gaps for this feature only
    - Identify any critical end-to-end auth flow not covered: e.g., resend button appearing after `email_not_confirmed` login failure, or SignupForm `successRedirect` prop being passed to `Form`
    - Focus only on gaps tied to the 5 scope items in this spec
    - Do NOT assess overall application test coverage
  - [ ] 5.3 Write up to 5 additional strategic tests if critical gaps exist
    - Maximum 5 new tests; skip if existing 10 tests already cover critical paths
    - Candidates: LoginForm renders resend button after `email_not_confirmed` response; SignupForm passes `successRedirect` prop; `EmailConfirmedHandler` complete state renders a link to `/profile/security/email`
    - Do NOT write exhaustive edge-case coverage
  - [ ] 5.4 Run all feature-specific tests
    - Run ONLY the tests related to this spec (Groups 1-4 test files plus any added in 5.3)
    - Expected total: 10-15 tests maximum
    - Do NOT run the entire application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (10-15 tests total)
- Critical auth flow paths for this spec are covered
- No more than 5 additional tests added in gap analysis
- Testing focused exclusively on this spec's 5 scope items

---

## Execution Order

Recommended implementation sequence:
1. Email-Confirmed Page Layout & Theme Tokens (Task Group 1) — independent
2. SecurityPageContent Split & Test Fix (Task Group 2) — independent
3. Signup Confirmation Page & SignupForm Redirect (Task Group 3) — independent
4. Resend Signup Confirmation Action & Login Form UI (Task Group 4) — independent; may begin once Group 3's message files are written since both touch `messages/en.json` and `messages/es.json`
5. Test Review & Gap Analysis (Task Group 5) — depends on Groups 1-4
