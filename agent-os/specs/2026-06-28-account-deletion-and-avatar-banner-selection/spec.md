# Specification: Account Deletion & Avatar/Banner Selection

## Goal

Add deferred account deletion with a 30-day grace period (OTP-confirmed for OAuth users, password-confirmed for email users), a Facebook data-deletion callback for compliance, and a MediaSelector-driven avatar and banner picker backed by DiceBear presets, OAuth images, and custom uploads.

## User Stories

- As a user, I want to schedule the deletion of my account and have a 30-day window to cancel, so that I can leave the platform without losing my data immediately.
- As a user, I want to choose my avatar and banner from presets, my OAuth profile picture, or a custom upload, so that I can personalise my profile without leaving the app.

## Specific Requirements

**Danger Zone route and sidebar entry**
- New route: `app/[locale]/(private)/profile/danger/page.tsx` — server component, no auth guard needed (layout already guards).
- Add "Danger Zone" entry to `ProfileAdminSidebar` in `features/profile/components/profile-admin-sidebar.tsx` with a `ShieldAlert` icon, shortcut `['5']`, `active: segment === 'danger'`, placed below Notifications.
- Add the translation key `profile.sidebar.dangerZone` to `messages/en.json` and `messages/es.json`.
- The page renders a `DangerZoneContainer` client component from `features/profile/components/`.

**Prisma migration — User model and UserDeletionLog**
- Add 11 new fields to the `User` model: `deletionRequestedAt`, `deletionScheduledAt`, `deletionReason`, `deletionIpAddress`, `deletionUserAgent`, `isDeletionCancelled`, `deletionCancelledAt`, `deletionCancelledReason`, `isAnonymized`, `anonymizedAt`, `accountLockedUntil` — follow camelCase convention already used in the existing schema.
- Add 2 new URL fields to `User`: `avatarUrl String?` and `bannerUrl String?`.
- Create new `UserDeletionLog` model with fields: `id`, `userId`, `action` (enum or string: `REQUEST`, `CANCEL`, `EXECUTE`), `reason`, `ipAddress`, `userAgent`, `additionalData Json?`, `createdAt`; with a relation back to `User`.
- Run a single Prisma migration: `prisma/migrations/<timestamp>_account_deletion_and_avatar_banner/migration.sql`.

**DELETION_CONFIG constants**
- Create `features/profile/constants/deletion.constants.ts` with a `DELETION_CONFIG` object: `IS_TESTING_MODE` driven by `process.env.NODE_ENV !== 'production'`, grace period (30 days prod / 2 minutes dev), GDPR retention 7 years, cron frequencies.
- Export helper functions `getGracePeriod()` and `getRetentionPeriod()` from the same file — use plain exported functions (no classes).

**Account deletion actions**
- `features/profile/actions/request-deletion.action.ts` — `requestDeletionAction(reason, confirmValue)`: reads `x-forwarded-for` / `user-agent` from `next/headers`, verifies password (email users) or OTP (OAuth users), calls a service that runs a Prisma `$transaction` to update `User` and create `UserDeletionLog` with `action: 'REQUEST'`, revalidates `/profile/danger`.
- `features/profile/actions/cancel-deletion.action.ts` — `cancelDeletionAction(reason?)`: no password required, runs `$transaction` to clear deletion fields, sets `isDeletionCancelled: true`, creates `UserDeletionLog` with `action: 'CANCEL'`, revalidates `/profile/danger`.
- `features/profile/actions/get-deletion-status.action.ts` — `getDeletionStatusAction()`: reads User deletion fields via Prisma, computes `isDeletionRequested`, `daysRemaining`, `canCancel`, `isAnonymized`, returns typed payload.
- All three actions use `actionWrapper` + `formatSuccess` / `formatError` from `@/features/global/utils/`.

**OTP reusable utility (features/auth)**
- `features/auth/actions/send-otp.action.ts` — `sendOtpAction(email)`: generates a 6-digit random numeric code, stores it in a Supabase table `otp_codes` (columns: `email`, `code`, `expires_at`, `used`) with TTL of 10 minutes, sends the code via Resend email using an existing email-template component in `features/global/components/email-templates/`; wraps with `actionWrapper`.
- `features/auth/actions/verify-otp.action.ts` — `verifyOtpAction(email, code)`: queries `otp_codes` for a valid, unexpired, unused row matching the email/code pair, marks it `used = true`; returns success or typed error; wraps with `actionWrapper`.
- `otp_codes` table created via a Prisma migration (or a standalone `supabase/migrations/add_otp_codes.sql` if using raw SQL for the TTL index); row-level security must allow inserts from server-side client only.
- OTP is reusable: any future action needing confirmation (email change, critical ops) calls `sendOtpAction` / `verifyOtpAction` directly.

**Deletion confirmation modal — two flows**
- `features/profile/components/delete-confirmation-modal.tsx` — two-step form driven by whether the user has a password (`user.hasPassword` from auth metadata).
- Email/password flow: single step — reason textarea (min 10 chars, Yup validation) + password field; submit calls `requestDeletionAction`.
- OAuth-only flow: step 1 — reason textarea + email field; on submit calls `sendOtpAction`; step 2 — 6-digit OTP input; on submit calls `verifyOtpAction` then `requestDeletionAction`.
- Use shadcn `Dialog` from `@/features/shadcn/components/ui/dialog`; modal state managed locally with `useState`.

**Countdown UI and DangerZoneContainer**
- `features/profile/hooks/use-countdown.ts` — adapted from `backup/features/account/hooks/use-countdown.ts`; uses `requestAnimationFrame` for second-level precision; returns `timeLeft { days, hours, minutes, seconds }`, `isExpired`, and `urgencyLevel` derived from time remaining.
- Urgency levels: `normal` (>14 days), `warning` (7–14 days), `orange` (1–7 days), `critical` (<1 day), `alarm` (<60 min).
- `features/profile/components/deletion-countdown.tsx` — renders days/hours/minutes blocks with Tailwind color classes per urgency level; always shows "Cancelar eliminación" button.
- `features/profile/components/danger-zone-container.tsx` — client component that calls `getDeletionStatusAction` on mount; conditionally renders either the "request deletion" state or the countdown + cancel flow.

**Post-deletion session polling**
- `features/profile/hooks/use-deletion-poll.ts` — polls `getDeletionStatusAction` every 30 seconds while `isDeletionRequested === true` and user session is active.
- On `isAnonymized === true`: calls Supabase client `signOut()`, clears `localStorage` and `sessionStorage`, redirects to `/login?message=account_deleted` after 3 seconds using `useRouter`.

**pg_cron SQL migration file**
- Create `supabase/migrations/add_deletion_cron.sql` (manual SQL, not a Prisma migration).
- File sections: (1) enable `pg_cron` extension; (2) PL/pgSQL function `anonymize_pending_deletions()` that finds `User` rows where `deletionScheduledAt <= now()` and `isAnonymized = false`, zeroes PII fields, sets `isAnonymized = true`, `anonymizedAt = now()`, `accountLockedUntil = now() + interval '7 years'`, inserts `UserDeletionLog` with `action = 'EXECUTE'`; (3) production cron schedule: daily at `0 3 * * *`; (4) testing variant: `* * * * *` — clearly commented, not both active at once.
- Include comments explaining which block to run in which environment.

**Facebook data-deletion callback**
- `app/[locale]/api/auth/facebook/data-deletion/route.ts` — `POST` handler; parses Facebook `signed_request` (base64url-encoded), verifies HMAC-SHA256 using `FACEBOOK_APP_SECRET` env var; looks up user by Facebook user ID; calls `requestDeletionAction` logic directly (server-to-server, no OTP/password); returns JSON `{ url, confirmation_code }`.
- Public deletion status page: `app/[locale]/(public)/deletion-status/page.tsx` — server component; reads `?id=` query param (confirmation code); queries `UserDeletionLog` for matching entry; renders pending/completed status; no auth required.
- Use the `crypto` module's `createHmac` for the HMAC verification (plain function, no `CryptoUtils` class from backup).

**Avatar/Banner MediaSelector integration**
- Adapt the backup `MediaSelector` pattern into the new app's existing `features/global/components/media/` structure (camera, editor, gallery sub-folders already present).
- Create `features/global/components/media/media-selector-dialog.tsx` — a Dialog-based wrapper that shows two tabs ("Mis archivos" and "Galería") with `MediaGrid`, upload zone, and a preset gallery grid.
- Avatar sources in order: current avatar URL, OAuth profile picture from `user.user_metadata.avatar_url` (shown in gallery tab, user must explicitly select), 30 DiceBear URLs generated with `https://api.dicebear.com/9.x/{style}/svg?seed={email}` for 30 different styles (fetched client-side, no re-upload), custom uploads (max 4 stored in `user-avatar` bucket).
- Banner sources: current banner URL, unlimited custom uploads in `user-banner` bucket, 8 curated preset URLs defined in `features/profile/constants/banner-presets.constants.ts`.
- Custom avatar limit: if 4 custom avatars exist, show an inline warning and disable the upload button; no auto-deletion.
- On selection confirm: call `updateAvatarAction` or `updateBannerAction` (new actions in `features/profile/actions/`) which update `user.avatarUrl` or `user.bannerUrl` via Prisma and revalidate `/profile`; use `uploadMediaAction` from `@/features/global/actions/media/upload-media.action.ts` for new file uploads.
- Render `MediaSelectorDialog` from `profile-header-visual.tsx` (avatar trigger on avatar element, banner trigger on banner area).

**Types**
- `features/profile/types/deletion.types.ts` — `DeletionStatus`, `DeletionUrgencyLevel`, `UserDeletionLogAction`, `CountdownTimeLeft`, `RequestDeletionInput`, `CancelDeletionInput`.
- `features/profile/types/media-selector.types.ts` — `AvatarSource`, `BannerSource`, `MediaSelectorMode` (`'avatar' | 'banner'`), `MediaSelectorDialogProps`.
- No inline types in components; always import from `types/`.

## Existing Code to Leverage

**`features/global/utils/action-wrapper.ts` + `format-response.ts`**
- All new actions must wrap with `actionWrapper` and return `formatSuccess` / `formatError`; this is the established pattern for consistent `ActionResponse<T>` across the app.

**`features/global/actions/media/upload-media.action.ts`, `get-user-media.action.ts`, `delete-media.action.ts`**
- Already support `user-avatar` and `user-banner` upload types, ownership validation by `entityId === dbUser.id`, and Supabase Storage path conventions; reuse directly without modification.

**`features/global/components/media/` (gallery, editor, camera sub-folders + `media-field.tsx`)**
- The `MediaGrid`, `MediaUploadZone`, `ImageEditorDialog`, and `CameraDialog` components are production-ready; the new `MediaSelectorDialog` must compose these rather than duplicate them.

**`backup/features/account/hooks/use-countdown.ts`**
- Port the `requestAnimationFrame` tick loop and the optimized state diffing logic into `features/profile/hooks/use-countdown.ts`; drop the `canCancelUntil` / `ActionTimeLeft` concept (not needed in this simplified flow).

**`backup/features/account/utils/deletion-calculator.ts` + `deletion-helpers.ts`**
- Port `calculateScheduledDeletionDate()` and `calculateDeletionStatus()` logic into `features/profile/utils/deletion-calculator.ts`; replace snake_case field names with the camelCase Prisma schema used in the new app.

**`features/profile/components/profile-admin-sidebar.tsx`**
- Extend `getMainNavButtons()` array and add `'danger'` to the segment switch for sub-nav (empty sub-nav for danger); follow the existing `NavBtn` type and shortcut pattern exactly.

## Out of Scope

- Facebook Login full integration (only the data-deletion compliance callback is built here).
- OTP used for email change confirmation (future branch).
- DiceBear avatar or OAuth image actually re-uploaded to Supabase Storage (CDN URL saved directly to `avatarUrl`).
- Wheel picker for avatar selection (not required; grid of presets is sufficient).
- Overlap validation or copy-schedule for opening hours (separate branch).
- Non-destructive crop coordinates (separate spec).
- 2FA, sessions tab, or any other profile security feature not listed.
- Payment method alias branding or QR upload (separate spec).
- Localized legal content in DB per locale (future migration).
- Any admin-side tooling to view or manage deletion requests.
