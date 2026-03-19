# Specification: Email Change (Profile Security)

## Goal
Allow authenticated users to change their email address from `/profile/security/email`, using Supabase's secure dual-confirmation flow, with a Prisma model to track pending requests and a manual status-check mechanism.

## User Stories
- As an authenticated user, I want to change my email address so that I can keep my account linked to my current inbox.
- As an authenticated user, I want to see the status of my pending email change request so that I know whether both confirmations have been completed.

## Specific Requirements

**EmailChangeRequest Prisma model**
- New model `EmailChangeRequest` mapped to `email_change_requests` table
- Fields: `id` (cuid), `userId` (relation to User), `oldEmail`, `newEmail`, `completed` (Boolean, default false), `cancelledAt` (DateTime?), `completedAt` (DateTime?), `expiresAt` (DateTime), `createdAt` (default now)
- Add `@@index([userId])` and `@@index([completed])` indexes
- Add `emailChangeRequests EmailChangeRequest[]` relation on the User model
- Generate a Prisma migration for this model

**Email change request schema**
- New `emailChangeSchema` in `features/auth/schemas/auth.schema.ts` with fields: `newEmail` (reuse `emailField`) and `currentPassword` (string, required)
- Export inferred type `EmailChangeInput`
- Add new validation message constants for `NEW_EMAIL_REQUIRED` and `SAME_EMAIL` (new email must differ from current) to `AUTH_VALIDATION_MESSAGES`

**handleRequestEmailChangeAction**
- New server action in `features/auth/actions/handle-request-email-change.action.ts`
- Follow the `handleChangePasswordAction` pattern: validate with schema, call `requireAuth()`, reauthenticate with `signInWithPassword` using currentPassword
- Check no active (non-completed, non-cancelled, non-expired) `EmailChangeRequest` exists for this user; throw error if one does
- Check newEmail differs from current `authUser.email`; throw if same
- Call `supabase.auth.updateUser({ email: newEmail })` to trigger Supabase dual-confirmation emails
- Create an `EmailChangeRequest` record via a data-layer function with `expiresAt` set to 1 hour from now
- Fire-and-forget activity log with `EMAIL_CHANGE_REQUEST` action
- Revalidate `/profile/security/email`
- Return success response

**handleCheckEmailChangeStatusAction**
- New server action in `features/auth/actions/handle-check-email-change-status.action.ts`
- Call `requireAuth()` to get fresh `authUser` and `dbUser`
- Find the active (non-completed, non-cancelled) `EmailChangeRequest` for this user
- If no pending request exists, return early with appropriate message
- If `expiresAt` has passed: mark request as `cancelledAt: now()`, return expired status
- Completion detection: if `authUser.email === pendingRequest.newEmail` and `authUser.new_email` is null, the process is complete -- mark `completed: true`, `completedAt: now()`, update `dbUser.email` via `updateUserData`, fire-and-forget `EMAIL_CHANGE_COMPLETED` log
- If not yet complete, return pending status (0 of 2 confirmed -- do NOT attempt to detect 1-of-2 state)
- Revalidate `/profile/security/email`

**handleCancelEmailChangeAction**
- New server action in `features/auth/actions/handle-cancel-email-change.action.ts`
- Call `requireAuth()`, find active `EmailChangeRequest`, set `cancelledAt: now()`
- There is no Supabase SDK method to revoke pending email change tokens; the record is simply marked cancelled so the UI stops showing pending state. The tokens will expire on their own
- Fire-and-forget `EMAIL_CHANGE_CANCELLED` activity log
- Revalidate `/profile/security/email`

**Data-layer functions**
- `features/auth/data/createEmailChangeRequest.data.ts` -- insert a new `EmailChangeRequest`
- `features/auth/data/findActiveEmailChangeRequest.data.ts` -- find non-completed, non-cancelled, non-expired request by userId
- `features/auth/data/updateEmailChangeRequest.data.ts` -- partial update by id (for marking completed or cancelled)
- Follow existing pattern in `insertActivityLog` and `updateUserData`: pure Prisma calls, no business logic

**Activity log constants**
- Add `EMAIL_CHANGE_REQUEST`, `EMAIL_CHANGE_CANCELLED`, `EMAIL_CHANGE_COMPLETED` to `ACTIVITY_ACTIONS` in `features/global/constants/activity-log.constants.ts`

**Auth message constants**
- Add success keys: `EMAIL_CHANGE_REQUEST` ("auth.success.emailChangeRequest"), `EMAIL_CHANGE_CANCELLED` ("auth.success.emailChangeCancelled"), `EMAIL_CHANGE_COMPLETED` ("auth.success.emailChangeCompleted")
- Add error keys: `EMAIL_CHANGE_ALREADY_PENDING` ("auth.errors.emailChangeAlreadyPending"), `EMAIL_CHANGE_NOT_FOUND` ("auth.errors.emailChangeNotFound"), `EMAIL_CHANGE_EXPIRED` ("auth.errors.emailChangeExpired"), `SAME_EMAIL` ("auth.errors.sameEmail")

**Email change page route**
- New page at `app/[locale]/(private)/profile/security/email/page.tsx`
- Follow the existing `profile/security/page.tsx` pattern: render `EmailChangePageContent` inside a `Suspense` boundary

**EmailChangePageContent async server component**
- `features/auth/components/EmailChangePageContent.tsx`
- Call `requireAuth()` and `findActiveEmailChangeRequest(dbUser.id)`
- Also run `handleCheckEmailChangeStatusAction` logic on load (to auto-detect completion)
- Render `EmailChangeForm` if no active request, or `EmailChangePendingStatus` if one exists
- Use `getTranslations('auth.security.email')` for i18n

**EmailChangeForm client component**
- `features/auth/components/EmailChangeForm.tsx` with `"use client"`
- Two fields: newEmail, currentPassword
- Submit calls `handleRequestEmailChangeAction`
- Use `useTranslations('auth.security.email')` for labels and messages
- Follow existing form patterns (e.g., `ChangePasswordForm`)

**EmailChangePendingStatus client component**
- `features/auth/components/EmailChangePendingStatus.tsx` with `"use client"`
- Display oldEmail and newEmail from the pending request
- Show two step indicators both as "pending" (do NOT show "1 of 2 confirmed" state -- it is not reliably detectable)
- When process is complete (detected via check), show both indicators as confirmed
- "Verificar estado" button that calls `handleCheckEmailChangeStatusAction` and refreshes state via `useRouter().refresh()`
- "Cancelar" button that calls `handleCancelEmailChangeAction`
- Show expiration time remaining

**Sidebar update**
- In `features/profile/components/profile-admin-sidebar.tsx`, in the `security` case of `getSubNavButtons`
- Fix the Password item: change `active: true` to `active: subSegment === ''`
- Add Email item between Password and 2FA: `{ icon: <Mail />, label: t('email'), href: \`${profileBase}/security/email\`, active: subSegment === 'email' }`
- Order: Password, Email, 2FA, Sessions

**i18n translations**
- Add keys under `auth.security.email` namespace in both `es` and `en` locale files
- Keys for: page title, page description, form labels (newEmail, currentPassword), submit button, pending status heading, step indicator labels, verify button, cancel button, success/error messages, expiration notice

## Existing Code to Leverage

**`features/auth/actions/handle-change-password.action.ts`**
- Exact pattern to replicate for the new email change action: `actionWrapper`, `requireAuth()`, reauthentication via `signInWithPassword`, fire-and-forget activity log, `revalidatePath`, `formatSuccess`
- The reauthentication block (lines 66-73) should be copied nearly verbatim for password verification before email change

**`features/auth/components/SecurityPageContent.tsx`**
- Pattern for the new `EmailChangePageContent` async server component: call `requireAuth()`, use `getTranslations`, conditionally render one of two child components based on state

**`features/auth/data/updateUser.data.ts`**
- Use this existing function to sync `dbUser.email` when email change completes (when `authUser.email` matches `newEmail`)

**`features/auth/schemas/auth.schema.ts` and `authFields.ts`**
- Reuse `emailField` from `authFields.ts` for the `newEmail` field in the new schema
- Follow existing schema composition pattern with yup and message key constants

**`features/profile/components/profile-admin-sidebar.tsx`**
- Already imports `Mail` icon from lucide-react (line 12)
- `subSegment` variable (line 42) already parses the URL correctly for matching `'email'`
- Security sub-nav (lines 59-64) is the exact block to modify

## Out of Scope
- Detecting which specific email (old or new) confirmed first -- not reliably possible via Supabase SDK
- Showing "1 of 2 confirmed" intermediate state -- only "0 of 2 pending" and "both confirmed" are supported
- Automatic polling via setInterval or useEffect -- only manual "Verificar estado" button and page-load check
- Sending custom transactional emails for the confirmation step -- Supabase handles the dual-confirmation emails natively
- Email change for OAuth-only users who have no password -- they must set a password first (existing SetupPasswordForm handles this)
- Rate limiting on email change requests beyond Supabase's built-in rate limits
- Admin-initiated email changes
- Email change history page or audit trail UI (activity logs are recorded but no UI to view them in this spec)
- Modifying the Supabase email templates for the confirmation emails
- 2FA and Sessions sub-nav items functionality (placeholder links remain as-is)
