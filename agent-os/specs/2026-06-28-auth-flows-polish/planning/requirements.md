# Spec Requirements: Auth Flows Polish

## Initial Description

Polish and fix the existing authentication flows. The auth feature has a lot already implemented (reset password, change password, change email, email-confirmed handler, setup password for OAuth users), but there are known issues: the email-confirmed page has a hardcoded black layout inconsistent with the app theme, SecurityPageContent tests are failing because the component signature doesn't match what tests expect, and there may be end-to-end flow gaps to verify and fix.

## Requirements Discussion

### First Round Questions

**Q1:** For the `email-confirmed` page layout fix, I'm assuming we should replace the hardcoded black layout with `AuthCard` and theme-aware Tailwind tokens and move the page into the `(public)` route group so it picks up the standard header and footer. Is that correct, or should it stay as a standalone page (no header/footer) but just with proper theme tokens?

**Answer:** Yes, move to `(public)` route group so it gets the standard header/footer with proper theme tokens. Better UX/UI.

**Q2:** For the `SecurityPageContent` test fix, I'm assuming the right approach is to split the component: keep a server component that fetches auth and determines `hasPasswordIdentity`, but extract a `SecurityPageView` (or equivalent client-renderable) component that accepts `hasPasswordIdentity` as a prop so tests can render it directly without mocking `requireAuth`. Is that the direction you want, or would you rather rewrite the tests to match the server component's current shape?

**Answer:** Yes, separate into server component (fetches auth, determines hasPasswordIdentity) + a `SecurityPageView` client-renderable component that accepts `hasPasswordIdentity` as prop. Fix the tests to render `SecurityPageView` directly.

**Q3:** After a successful password change in `ChangePasswordForm`, the form resets but the user stays on the same page with a toast. After a successful password setup in `SetupPasswordForm`, it calls `router.refresh()`. I'm assuming this behavior is intentional and no redirect is needed. Is that correct, or should one of those forms redirect somewhere after success?

**Answer:** Keep current behavior — toast + form reset without redirect is correct. User is already on the security page.

**Q4:** After signup, the `SignupForm` shows a success toast but stays on the page (no `successRedirect`). Since Supabase email confirmation is required, the user needs to check their email before they can log in. I'm assuming the success toast message is enough feedback, and no dedicated "check your email" page is needed for signup confirmation. Is that correct, or should signup redirect to a confirmation-pending page?

**Answer:** Create a dedicated confirmation-pending page (like `/signup/confirmation` or similar), following the same pattern as `/reset-password/confirmation`. Currently shows a warning under the form but a dedicated page is cleaner.

**Q5:** When login fails with `email_not_confirmed`, the user sees an error message but has no way to resend the confirmation email from the login page. Should this spec add a "resend confirmation email" button/link that appears specifically when the `email_not_confirmed` error occurs on the login page?

**Answer:** YES — add a "resend confirmation email" button/link that appears specifically when the `email_not_confirmed` error occurs on the login page.

**Q6:** Are there any other specific auth flow bugs noticed from manual testing?

**Answer:** None specifically mentioned.

### Existing Code to Reference

**Similar Features Identified:**
- Feature: Reset password confirmation page — Path: `app/[locale]/(public)/reset-password/confirmation/page.tsx`
  Signup confirmation page should follow the same layout and UX pattern (centered card with icon, message, back-to-login link).
- Feature: AuthCard component — Path: `features/auth/components/AuthCard.tsx`
  The email-confirmed page should adopt `AuthCard` the same way `reset-password/update` page does.
- Feature: Reset-password update page — Path: `app/[locale]/(public)/reset-password/update/page.tsx`
  Reference for how to integrate `AuthCard` into the `(public)` route group with two-column desktop layout.
- Feature: SecurityPageContent server component — Path: `features/auth/components/SecurityPageContent.tsx`
  This is the component to split. The new `SecurityPageView` should render `ChangePasswordForm` or `SetupPasswordForm` based on the `hasPasswordIdentity` prop.
- Feature: SecurityPageContent test — Path: `__tests__/features/auth/components/security-components.test.tsx`
  Tests already expect `hasPasswordIdentity` prop on a renderable component — update imports and component name to use `SecurityPageView`.
- Feature: LoginForm — Path: `features/auth/components/LoginForm.tsx` and `features/auth/actions/handle-login.action.ts`
  The `email_not_confirmed` error is already thrown in `handle-login.action.ts`. The LoginForm needs to detect this specific error and show a "resend confirmation" link/button.

### Follow-up Questions

None needed. All decisions were clear from initial answers.

## Visual Assets

### Files Provided:
No visual assets provided.

### Visual Insights:
No visual assets to analyze.

## Requirements Summary

### Functional Requirements

- Move `app/[locale]/auth/email-confirmed/page.tsx` into the `(public)` route group (`app/[locale]/(public)/auth/email-confirmed/page.tsx` or `app/[locale]/(public)/email-confirmed/page.tsx`) so it inherits the public layout with header and footer.
- Replace hardcoded hex colors and black backgrounds in the email-confirmed page and `EmailConfirmedHandler` component with Tailwind CSS theme tokens (`bg-card`, `text-foreground`, `text-muted-foreground`, `text-primary`, `text-destructive`, etc.).
- Refactor `SecurityPageContent` into two components:
  - `SecurityPageContent` (async server component): fetches auth via `requireAuth()`, determines `hasPasswordIdentity`, renders `SecurityPageView`.
  - `SecurityPageView` (sync client-renderable component): accepts `hasPasswordIdentity: boolean` prop, renders `ChangePasswordForm` or `SetupPasswordForm` accordingly with heading and description.
- Update `__tests__/features/auth/components/security-components.test.tsx` to import and render `SecurityPageView` instead of `SecurityPageContent`, fixing the 2 failing tests.
- Add a `/signup/confirmation` page in the `(public)` route group, following the same layout/pattern as `/reset-password/confirmation` — centered card, icon, "check your email" message, back-to-login link.
- Update `SignupForm` (or the signup action response) to redirect to `/signup/confirmation` on success instead of staying on the signup page.
- On the login page, when the `email_not_confirmed` error is returned, display a "Resend confirmation email" button or link beneath the error message. Clicking it should call a new server action that triggers Supabase to resend the confirmation email to the address entered in the form.

### Reusability Opportunities

- `AuthCard` component (`features/auth/components/AuthCard.tsx`) for the email-confirmed page layout — same wrapper used on login, signup, reset-password/update.
- `reset-password/confirmation/page.tsx` as a direct template for the new `signup/confirmation` page.
- `AUTH_ERROR_MESSAGES` and `AUTH_SUCCESS_MESSAGES` constants in `features/auth/constants/messages.ts` for any new action messages.
- `actionWrapper` and `formatSuccess` utilities in `features/global/utils/` for any new server action.
- The `Form` wrapper component in `features/global/components/form` for any form that needs loading/error/success handling.

### Scope Boundaries

**In Scope:**
- Fix email-confirmed page: move to `(public)` route group, replace hardcoded black layout with theme-aware tokens and `AuthCard`.
- Fix `EmailConfirmedHandler` component: replace hardcoded hex colors with Tailwind CSS theme tokens.
- Refactor `SecurityPageContent` into `SecurityPageContent` (server) + `SecurityPageView` (testable component accepting prop).
- Fix 2 failing tests in `security-components.test.tsx` by targeting `SecurityPageView`.
- Add `/signup/confirmation` page in `(public)` route group (same pattern as `/reset-password/confirmation`).
- Update signup flow to redirect to `/signup/confirmation` on success.
- Add "resend confirmation email" capability on the login page when the `email_not_confirmed` error occurs (new server action + conditional UI in `LoginForm`).
- Add i18n keys in `messages/en.json` and `messages/es.json` for any new UI strings.

**Out of Scope:**
- Any changes to the reset-password update flow (already working).
- Changes to the change-email or email-change pending status UI.
- Post-password-change or post-password-setup redirects (current toast + reset is intentional).
- OAuth callback edge cases not identified in testing.
- Resend confirmation email from anywhere other than the login page `email_not_confirmed` error state.

### Technical Considerations

- `email-confirmed` page is currently at `app/[locale]/auth/email-confirmed/` (outside any route group). Moving it to `(public)` requires creating `app/[locale]/(public)/auth/email-confirmed/page.tsx` or dropping the `auth/` segment (e.g. `app/[locale]/(public)/email-confirmed/page.tsx`). The correct path must not conflict with any existing routes.
- The `proxy.ts` middleware matcher excludes `auth/callback` but does not currently exclude `auth/email-confirmed`. After moving, the new path must remain reachable by unauthenticated users (the email-change confirmation can be clicked in a different browser/device without an active session). The `(public)` route group has no auth guard, so this is safe.
- `SecurityPageView` should be a regular (non-async) function component with `"use client"` if it uses client hooks, or a plain server-renderable component if it does not. Since it only renders `ChangePasswordForm` or `SetupPasswordForm` (both client components), it can be a plain function without directive.
- The resend confirmation email server action should call `supabase.auth.resend({ type: 'signup', email })`. The email value must come from the login form input — the `LoginForm` component needs to surface the entered email to the error handler.
- New i18n strings needed at minimum: resend confirmation button label, resend success message, resend error message, signup confirmation page content.
- All new components and actions must follow the feature-based structure under `features/auth/`.
- No classes — functions only (per project conventions).
- Types for new component props go in `features/auth/types/components.ts`.
