# Specification: Auth Flows Polish

## Goal

Fix five known issues in the existing authentication flows: harden the email-confirmed page layout to use theme tokens inside the public layout, split SecurityPageContent so tests can render it without mocking server-only utilities, redirect signup to a dedicated confirmation page, and let the login page resend the confirmation email when the `email_not_confirmed` error is returned.

## User Stories

- As a user who registers with email, I want to land on a clear "check your inbox" page after signup so I know I need to confirm my email before logging in.
- As a user who can't log in because my email is unconfirmed, I want to resend the confirmation email directly from the login page so I don't have to hunt for the original email.

## Specific Requirements

**1. Move email-confirmed page into the (public) route group**
- Delete `app/[locale]/auth/email-confirmed/page.tsx` (standalone page outside route groups).
- Create `app/[locale]/(public)/auth/email-confirmed/page.tsx` so the page inherits the standard public header/footer layout.
- Wrap `EmailConfirmedHandler` in `AuthCard` (same pattern as `reset-password/update/page.tsx`), removing the hardcoded `min-h-screen bg-black` container.
- Add `export const dynamic = 'force-dynamic'` to the new page because query params (`message`, `requestId`) vary per request.
- Keep the URL path `/auth/email-confirmed` unchanged so existing Supabase redirect URLs remain valid.

**2. Replace hardcoded hex colors in EmailConfirmedHandler with theme tokens**
- Replace `bg-[#1a1a1a]`, `bg-black`, `text-white` with `bg-card`, `text-foreground`.
- Replace `text-[#999]`, `text-[#666]` with `text-muted-foreground`.
- Replace `bg-[#e56c43]/20`, `text-[#e56c43]` with `bg-primary/20`, `text-primary`.
- Replace `bg-red-900/30`, `text-red-400` with `bg-destructive/20`, `text-destructive`.
- Replace `bg-green-900/30`, `text-green-400` with `bg-success/20` and a suitable success token (or `text-green-600` if no semantic token exists — check existing usage in codebase first).
- Do not change component logic, only color class values.

**3. Refactor SecurityPageContent into server + view components**
- Rename/keep the async server component as `SecurityPageContent` in `features/auth/components/SecurityPageContent.tsx`; it calls `requireAuth()`, computes `hasPasswordIdentity`, then renders `<SecurityPageView hasPasswordIdentity={...} />`.
- Extract `SecurityPageView` as a separate non-async function component in `features/auth/components/SecurityPageView.tsx`; it accepts `hasPasswordIdentity: boolean` as a prop and renders the heading, description, and the correct form (`ChangePasswordForm` or `SetupPasswordForm`).
- `SecurityPageView` does not call `requireAuth()` or any async utilities, making it directly renderable in tests.
- Export `SecurityPageView` from `features/auth/components/index.ts`.
- Add `SecurityPageViewProps` type (`{ hasPasswordIdentity: boolean }`) to `features/auth/types/components.ts`.

**4. Fix 2 failing tests in security-components.test.tsx**
- Change the import in `__tests__/features/auth/components/security-components.test.tsx` from `SecurityPageContent` to `SecurityPageView`.
- Update the `describe` block label to `SecurityPageView`.
- All three test cases render `<SecurityPageView hasPasswordIdentity={true|false} />` directly — no server-action mocking needed for the component itself.
- Keep the existing mock modules for `next/navigation`, `next-intl`, `sonner`, and the two action files unchanged.

**5. Add /signup/confirmation page and redirect signup on success**
- Create `app/[locale]/(public)/signup/confirmation/page.tsx` following the exact structure of `reset-password/confirmation/page.tsx`: `Container` → centered `Card` → icon (`MailIcon` or `CheckCircle2Icon`) → `CardTitle` + `CardDescription` → instructions note → back-to-login `Button`.
- Add `generateMetadata` using `getTranslations('auth.signup.confirmation.page')`.
- Add i18n keys under `auth.signup.confirmation` in `messages/en.json` and `messages/es.json`: `page.title`, `page.description`, `title`, `description`, `instructions`, `note.title`, `note.message`, `actions.backToLogin`, `links.needHelp`, `links.helpLink`.
- Update `SignupForm` to pass `successRedirect="/signup/confirmation"` to the `Form` wrapper so a successful signup navigates to the new page instead of staying on the signup form.
- Remove the existing inline warning or success text under the signup form if present, since the dedicated page replaces it.

**6. Resend confirmation email from login page on email_not_confirmed error**
- Create `features/auth/actions/handle-resend-signup-confirmation.action.ts`; it accepts `{ email: string }`, validates with a simple Yup email schema, calls `supabase.auth.resend({ type: 'signup', email })`, and returns a `ServerResponse` via `actionWrapper` and `formatSuccess`/error pattern. Use `AUTH_SUCCESS_MESSAGES.RESEND_SIGNUP_CONFIRMATION` and `AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED` for responses.
- Add `RESEND_SIGNUP_CONFIRMATION: 'auth.success.resendSignupConfirmation'` to `AUTH_SUCCESS_MESSAGES` in `features/auth/constants/messages.ts`.
- In `LoginForm`, wrap `handleLoginAction` in a local async function that inspects the returned `ServerResponse.message` key before passing the result back to the `Form` wrapper. When the message key equals `AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED`, set local state `showResend: true` and `pendingEmail: string` (from the current form value). Reset both when any other error or success occurs.
- When `showResend` is true, render a `Button` variant `link` or `ghost` beneath the `Form` that calls `handleResendSignupConfirmationAction({ email: pendingEmail })` and shows a toast for success/error.
- Add i18n keys `auth.login.resendConfirmation.button`, `auth.login.resendConfirmation.sending`, and `auth.success.resendSignupConfirmation` in both message files.
- The resend button is only visible in the `email_not_confirmed` error state; it is hidden on initial render and after any other form outcome.

## Existing Code to Leverage

**`app/[locale]/(public)/reset-password/confirmation/page.tsx`**
- Direct template for the new `/signup/confirmation` page: same `Container` → centered `Card` → icon → `CardTitle` + `CardDescription` → instructions note → `Button` back-to-login → help link structure.
- Copy the page structure, replace the icon with `MailIcon` and swap all translation namespaces to `auth.signup.confirmation`.

**`features/auth/components/AuthCard.tsx`**
- Used on `reset-password/update` to wrap content inside the public layout; use it the same way on the new `email-confirmed` page.
- Accepts `heading`, `description`, `footer`, and `children`; the `EmailConfirmedHandler` becomes the child.

**`features/auth/constants/messages.ts` — `AUTH_SUCCESS_MESSAGES` / `AUTH_ERROR_MESSAGES`**
- All new server action messages must be added here as new keys; no hardcoded strings in actions.
- `AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED` already exists and is what `handle-login.action.ts` throws — use this key as the comparison value in the `LoginForm` wrapper.

**`features/auth/actions/handle-resend-email-change.action.ts`**
- Pattern reference for calling `supabase.auth.resend()`; the new signup resend action follows the same `actionWrapper` → `supabase.auth.resend({ type: 'signup', email })` → `formatSuccess` structure.
- Handles the `429` rate-limit case with `AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED` — replicate this guard in the new action.

**`features/global/components/form/form.tsx` — `Form` wrapper**
- `SignupForm` passes `successRedirect` to trigger navigation on success; add `successRedirect="/signup/confirmation"` to the existing `Form` in `SignupForm`.
- `LoginForm` uses the `formAction` prop; replace it with an inline wrapper function that intercepts the `ServerResponse` to detect the `email_not_confirmed` message key before the wrapper processes the result.

## Out of Scope

- Changes to the reset-password update or request flows.
- Changes to the change-email or email-change-pending-status UI.
- Post-password-change or post-password-setup redirects (current toast + reset behavior is intentional).
- Resend confirmation email from any page other than the login `email_not_confirmed` error state.
- OAuth callback edge cases not identified during testing.
- Multi-locale legal content in the database (separate future migration).
- Adding a help/support link that actually navigates (remains `cursor-not-allowed` placeholder, same as reset-password/confirmation).
- Any visual redesign of existing auth pages beyond the theme-token swap on EmailConfirmedHandler.
- Opening hours or other non-auth features.
