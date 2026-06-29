# Task Breakdown: Account Deletion & Avatar/Banner Selection

## Overview
Total Task Groups: 8
Total Tasks: ~65 sub-tasks

## Task List

---

### Database Layer

#### Task Group 1: Prisma Migration — User Fields, UserDeletionLog, avatarUrl/bannerUrl
**Dependencies:** None

- [x] 1.0 Complete Prisma schema changes and run migration
  - [x] 1.1 Write 2–4 focused tests for Prisma schema integrity
    - Verify `User` model now accepts all 11 deletion fields (`deletionRequestedAt`, `deletionScheduledAt`, etc.)
    - Verify `User.avatarUrl` and `User.bannerUrl` are nullable strings
    - Verify `UserDeletionLog` can be created with a valid `userId` relation
    - Verify `UserDeletionLog` cascade/relation query from `User` side
  - [x] 1.2 Add 11 deletion fields to `User` model in `prisma/schema.prisma`
    - Fields: `deletionRequestedAt DateTime?`, `deletionScheduledAt DateTime?`, `deletionReason String?`, `deletionIpAddress String?`, `deletionUserAgent String?`, `isDeletionCancelled Boolean @default(false)`, `deletionCancelledAt DateTime?`, `deletionCancelledReason String?`, `isAnonymized Boolean @default(false)`, `anonymizedAt DateTime?`, `accountLockedUntil DateTime?`
    - Follow camelCase convention already used in the existing schema
  - [x] 1.3 Add `avatarUrl String?` and `bannerUrl String?` to `User` model in `prisma/schema.prisma`
  - [x] 1.4 Add `UserDeletionLog` model to `prisma/schema.prisma`
    - Fields: `id Int @id @default(autoincrement())`, `userId Int`, `action String`, `reason String?`, `ipAddress String?`, `userAgent String?`, `additionalData Json?`, `createdAt DateTime @default(now())`
    - Relation: `user User @relation(fields: [userId], references: [id])`
    - Add back-relation `deletionLogs UserDeletionLog[]` on `User`
  - [x] 1.5 Run Prisma migration and regenerate types
    - Run: `bunx prisma migrate dev --name account_deletion_and_avatar_banner`
    - Review generated SQL in `prisma/migrations/<timestamp>_account_deletion_and_avatar_banner/migration.sql`
    - Run: `bunx prisma generate` to update TypeScript types
  - [x] 1.6 Ensure schema integrity tests pass
    - Run only the 2–4 tests written in 1.1
    - Verify migrations apply cleanly
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- All 11 deletion fields, `avatarUrl`, `bannerUrl`, and `UserDeletionLog` are present in the Prisma client types
- Single migration file created at `prisma/migrations/<timestamp>_account_deletion_and_avatar_banner/migration.sql`
- `bunx prisma migrate status` shows no pending migrations
- Schema integrity tests (1.1) pass

---

### OTP Utility Layer

#### Task Group 2: Reusable OTP Actions + otp_codes Table
**Dependencies:** None (can run in parallel with Task Group 1; `otp_codes` is a raw SQL migration independent of Prisma)

- [x] 2.0 Complete OTP utility — table, send action, verify action
  - [x] 2.1 Write 4–6 focused tests for OTP critical paths
    - Verify `sendOtpAction` inserts a row in `otp_codes` with correct TTL (`expires_at` ~10 minutes from now)
    - Verify `sendOtpAction` sends an email via Resend (mock Resend in tests)
    - Verify `verifyOtpAction` returns success for a valid, unexpired, unused code
    - Verify `verifyOtpAction` marks the row `used = true` after successful verification
    - Verify `verifyOtpAction` returns a typed error for an expired code
    - Verify `verifyOtpAction` returns a typed error for an already-used code
  - [x] 2.2 Create `supabase/migrations/add_otp_codes.sql`
    - Table: `otp_codes (id uuid primary key default gen_random_uuid(), email text not null, code text not null, expires_at timestamptz not null, used boolean default false, created_at timestamptz default now())`
    - Index on `(email, code, used)` for fast lookup
    - RLS: enable row-level security; allow `INSERT` from service-role key only (no anon access); allow `UPDATE` (to mark used) from service-role only
    - Add comment explaining this is a manual step via Supabase SQL Editor or `supabase db push`
  - [x] 2.3 Create `features/auth/actions/send-otp.action.ts`
    - Function: `sendOtpAction(email: string): Promise<ActionResponse<void>>`
    - Generate a 6-digit random numeric code using `Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0')`
    - Insert into `otp_codes` via Supabase service-role client with `expires_at = now() + 10 minutes`
    - Send code via Resend using an existing email-template component from `features/global/components/email-templates/`
    - Wrap with `actionWrapper` from `@/features/global/utils/`
    - Import Supabase service-role client from `@/features/core` (not anon)
  - [x] 2.4 Create `features/auth/actions/verify-otp.action.ts`
    - Function: `verifyOtpAction(email: string, code: string): Promise<ActionResponse<void>>`
    - Query `otp_codes` for matching row where `email = $1 AND code = $2 AND used = false AND expires_at > now()`
    - If not found: return `formatError` with typed message
    - If found: `UPDATE otp_codes SET used = true WHERE id = $found_id`
    - Wrap with `actionWrapper`
  - [x] 2.5 Export both new actions from `features/auth/actions/index.ts`
  - [x] 2.6 Ensure OTP tests pass
    - Run only the 4–6 tests written in 2.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 4–6 tests written in 2.1 pass
- `otp_codes` SQL migration file is ready for manual application
- `sendOtpAction` and `verifyOtpAction` follow the `actionWrapper` + `formatSuccess` / `formatError` pattern
- OTP actions exported from the auth actions index

---

### Deletion Feature — Core Logic

#### Task Group 3: Deletion Constants, Types, Utils, Data, Services, Actions
**Dependencies:** Task Group 1

- [ ] 3.0 Complete deletion core logic layer
  - [ ] 3.1 Write 4–6 focused tests for deletion business logic
    - Verify `requestDeletionAction` calls the service with correct `action: 'REQUEST'` log entry
    - Verify `requestDeletionAction` rejects if password is wrong (email/password user)
    - Verify `requestDeletionAction` rejects if OTP not verified (OAuth user path)
    - Verify `cancelDeletionAction` sets `isDeletionCancelled: true` and clears deletion fields
    - Verify `getDeletionStatusAction` returns correct `daysRemaining` based on `deletionScheduledAt`
    - Verify `getDeletionStatusAction` returns `isAnonymized: true` when the User flag is set
  - [ ] 3.2 Create `features/profile/types/deletion.types.ts`
    - Export: `DeletionStatus`, `DeletionUrgencyLevel` (union: `'normal' | 'warning' | 'orange' | 'critical' | 'alarm'`), `UserDeletionLogAction` (union: `'REQUEST' | 'CANCEL' | 'EXECUTE'`), `CountdownTimeLeft`, `RequestDeletionInput`, `CancelDeletionInput`
    - No inline types anywhere — all imports come from this file
  - [ ] 3.3 Create `features/profile/constants/deletion.constants.ts`
    - Export `DELETION_CONFIG` object: `IS_TESTING_MODE: process.env.NODE_ENV !== 'production'`, `GRACE_PERIOD_DAYS: 30` (prod), `GRACE_PERIOD_MINUTES: 2` (dev), `GDPR_RETENTION_YEARS: 7`, cron frequencies
    - Export plain functions `getGracePeriod(): number` and `getRetentionPeriod(): number` — use functions, not classes
    - Export from `features/profile/constants/index.ts`
  - [ ] 3.4 Create `features/profile/utils/deletion-calculator.ts`
    - Port `calculateScheduledDeletionDate()` from `backup/features/account/utils/deletion-calculator.ts`
    - Port `calculateDeletionStatus()` from `backup/features/account/utils/deletion-helpers.ts`
    - Replace snake_case field names from backup with camelCase Prisma field names used in the new schema
    - Use plain exported functions (no classes)
    - Use `getGracePeriod()` from `deletion.constants.ts`
  - [ ] 3.5 Create deletion data layer functions in `features/profile/data/`
    - `get-user-for-deletion.data.ts` — query User by id, select only deletion fields; returns typed User subset
    - `update-user-deletion.data.ts` — `updateUserDeletionData(userId, fields)`: Prisma update for deletion fields
    - `create-deletion-log.data.ts` — `createDeletionLogData(entry)`: Prisma create for `UserDeletionLog`
    - Each file imports `prisma` from `@/features/core`
  - [ ] 3.6 Create deletion service in `features/profile/services/deletion.service.ts`
    - `requestDeletionService(userId, input)`: runs Prisma `$transaction` — updates User, creates `UserDeletionLog` with `action: 'REQUEST'`; reads `x-forwarded-for` / `user-agent` passed in from action layer
    - `cancelDeletionService(userId, input)`: runs Prisma `$transaction` — clears deletion fields, sets `isDeletionCancelled: true`, creates `UserDeletionLog` with `action: 'CANCEL'`
    - No auth logic in the service — validation happens in the action layer above
    - Plain exported functions, no classes
  - [ ] 3.7 Create `features/profile/actions/request-deletion.action.ts`
    - Function: `requestDeletionAction(reason: string, confirmValue: string)`
    - Read `x-forwarded-for` and `user-agent` from `next/headers`
    - Determine user auth type from `getCurrentUser()` (check `user.user_metadata.hasPassword`)
    - Email/password path: verify password via existing Supabase `signInWithPassword` check
    - OAuth-only path: the OTP must already be verified before calling this action (modal handles sequencing); action checks a session flag or the caller passes a verified token
    - Call `requestDeletionService`
    - `revalidatePath('/profile/danger')`
    - Wrap with `actionWrapper`; use Yup for input validation
    - Export from `features/profile/actions/index.ts`
  - [ ] 3.8 Create `features/profile/actions/cancel-deletion.action.ts`
    - Function: `cancelDeletionAction(reason?: string)`
    - No password re-entry required
    - Call `cancelDeletionService`
    - `revalidatePath('/profile/danger')`
    - Wrap with `actionWrapper`
    - Export from `features/profile/actions/index.ts`
  - [ ] 3.9 Create `features/profile/actions/get-deletion-status.action.ts`
    - Function: `getDeletionStatusAction(): Promise<ActionResponse<DeletionStatus>>`
    - Query User deletion fields via `getUserForDeletionData`
    - Compute `isDeletionRequested`, `daysRemaining`, `canCancel`, `isAnonymized` using `calculateDeletionStatus()` from utils
    - Wrap with `actionWrapper`; return typed `DeletionStatus` payload
    - Export from `features/profile/actions/index.ts`
  - [ ] 3.10 Ensure core logic tests pass
    - Run only the 4–6 tests written in 3.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 4–6 tests written in 3.1 pass
- All three actions use `actionWrapper` + `formatSuccess` / `formatError`
- Service layer uses Prisma `$transaction` for both request and cancel flows
- `revalidatePath('/profile/danger')` called after each mutation
- Types imported from `deletion.types.ts`, never inline

---

### Deletion Feature — UI & Route

#### Task Group 4: Danger Zone Route, Sidebar Entry, Countdown, Confirmation Modals, Container
**Dependencies:** Task Group 3

- [ ] 4.0 Complete deletion UI layer
  - [ ] 4.1 Write 2–4 focused tests for deletion UI behavior
    - Verify `useCountdown` returns correct `urgencyLevel: 'critical'` when time remaining is under 24 hours
    - Verify `useCountdown` returns `isExpired: true` when `deletionScheduledAt` is in the past
    - Verify `DangerZoneContainer` renders the countdown view when `isDeletionRequested` is true
    - Verify `DangerZoneContainer` renders the "request deletion" button state when deletion is not requested
  - [ ] 4.2 Add i18n translation keys
    - Add `profile.sidebar.dangerZone` to `messages/en.json` (value: "Danger Zone")
    - Add `profile.sidebar.dangerZone` to `messages/es.json` (value: "Zona de peligro")
    - Add all deletion-flow UI strings needed by new components (modal titles, button labels, countdown labels, error messages) to both locale files
  - [ ] 4.3 Add "Danger Zone" entry to `ProfileAdminSidebar`
    - File: `features/profile/components/profile-admin-sidebar.tsx`
    - Extend `getMainNavButtons()` array with a new entry: icon `ShieldAlert`, translation key `profile.sidebar.dangerZone`, href `/profile/danger`, shortcut `['5']`
    - Add `'danger'` case to the segment switch (empty sub-nav array for this entry)
    - Follow the existing `NavBtn` type and shortcut pattern exactly
  - [ ] 4.4 Create `features/profile/hooks/use-countdown.ts`
    - Port the `requestAnimationFrame` tick loop from `backup/features/account/hooks/use-countdown.ts`
    - Port the optimised state-diffing logic (only update state when `days/hours/minutes/seconds` actually change)
    - Drop the `canCancelUntil` / `ActionTimeLeft` concept (not needed in the simplified flow)
    - Return: `timeLeft: CountdownTimeLeft`, `isExpired: boolean`, `urgencyLevel: DeletionUrgencyLevel`
    - Urgency thresholds: `normal` (>14 days), `warning` (7–14 days), `orange` (1–7 days), `critical` (<1 day), `alarm` (<60 min)
  - [ ] 4.5 Create `features/profile/hooks/use-deletion-poll.ts`
    - Polls `getDeletionStatusAction` every 30 seconds while `isDeletionRequested === true` and user session is active
    - On `isAnonymized === true`: call Supabase client `signOut()`, clear `localStorage` and `sessionStorage`, redirect to `/login?message=account_deleted` using `useRouter` after a 3-second delay
    - Use `useEffect` + `setInterval`; clear interval on unmount
  - [ ] 4.6 Create `features/profile/components/deletion-countdown.tsx`
    - Client component; uses `useCountdown` hook
    - Renders days / hours / minutes blocks with Tailwind color classes driven by `urgencyLevel`
    - Always shows "Cancelar eliminación" button that opens cancel modal
    - Show alarm-level alert styling when `urgencyLevel === 'alarm'`
    - Props defined in `features/profile/types/deletion.types.ts` (add `DeletionCountdownProps`)
  - [ ] 4.7 Create `features/profile/components/delete-confirmation-modal.tsx`
    - Client component; uses shadcn `Dialog` from `@/features/shadcn/components/ui/dialog`
    - Determine user type from prop `hasPassword: boolean`
    - Email/password flow (single step): reason textarea (min 10 chars, Yup validation) + password field; submit calls `requestDeletionAction`
    - OAuth-only flow (two steps): step 1 — reason textarea + email field; submit calls `sendOtpAction`; step 2 — 6-digit OTP input; submit calls `verifyOtpAction` then `requestDeletionAction`
    - Manage step state with `useState`; use `useTransition` for each async action call
    - Show toast on error; close modal on success
    - Props defined in `features/profile/types/deletion.types.ts` (add `DeleteConfirmationModalProps`)
  - [ ] 4.8 Create `features/profile/components/cancel-deletion-modal.tsx`
    - Client component; uses shadcn `Dialog`
    - Optional reason textarea; submit calls `cancelDeletionAction`; use `useTransition`
    - No password re-entry required
    - Props defined in `features/profile/types/deletion.types.ts` (add `CancelDeletionModalProps`)
  - [ ] 4.9 Create `features/profile/components/danger-zone-container.tsx`
    - Client component (`'use client'`)
    - On mount, calls `getDeletionStatusAction`; stores result in `useState`
    - Uses `useDeletionPoll` hook while deletion is requested
    - Conditionally renders:
      - When not requested: "Eliminar cuenta" button that opens `DeleteConfirmationModal`
      - When requested: `DeletionCountdown` + `CancelDeletionModal` trigger
    - Show loading skeleton while initial fetch is in-flight
  - [ ] 4.10 Create `app/[locale]/(private)/profile/danger/page.tsx`
    - Server component; no explicit auth guard needed (private layout already guards)
    - Renders `<DangerZoneContainer />` from `features/profile/components/`
    - Use `getTranslations` for any server-side i18n needs
  - [ ] 4.11 Ensure deletion UI tests pass
    - Run only the 2–4 tests written in 4.1
    - Manually verify the sidebar shows the Danger Zone entry at position 5
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 4.1 pass
- Route `/profile/danger` renders with the sidebar entry highlighted
- Two-step OTP modal flow works end-to-end for OAuth users
- Password confirmation flow works for email/password users
- Countdown updates in real-time and changes color based on urgency
- Cancellation clears the countdown and returns to the request state
- Post-anonymization polling signs the user out and redirects to `/login?message=account_deleted`

---

### Avatar & Banner Feature

#### Task Group 5: MediaSelectorDialog, Update Actions, Profile Header Integration
**Dependencies:** Task Group 1

- [ ] 5.0 Complete avatar/banner media selector
  - [ ] 5.1 Write 2–4 focused tests for avatar/banner actions and selector
    - Verify `updateAvatarAction` updates `user.avatarUrl` via Prisma and revalidates `/profile`
    - Verify `updateBannerAction` updates `user.bannerUrl` via Prisma and revalidates `/profile`
    - Verify `MediaSelectorDialog` renders "Mis archivos" and "Galería" tabs
    - Verify the upload button is disabled and a warning is shown when 4 custom avatars already exist
  - [ ] 5.2 Create `features/profile/types/media-selector.types.ts`
    - Export: `AvatarSource`, `BannerSource`, `MediaSelectorMode` (`'avatar' | 'banner'`), `MediaSelectorDialogProps`
    - No inline types in any component file — all imports from this file
  - [ ] 5.3 Create `features/profile/constants/banner-presets.constants.ts`
    - Export `BANNER_PRESETS` array of 8 curated preset URLs with labels matching the 8 aesthetics described in the spec (minimalist concrete, abstract gradient mesh, aerial city lights, dense forest path, geometric low-poly, sunlit terracotta, dark ink wash, blurred bokeh)
    - Export from `features/profile/constants/index.ts`
  - [ ] 5.4 Create `features/global/components/media/media-selector-dialog.tsx`
    - Client component; wraps shadcn `Dialog` from `@/features/shadcn/components/ui/dialog`
    - Props driven by `MediaSelectorDialogProps` from `@/features/profile/types/media-selector.types`
    - Two tabs using shadcn `Tabs`: "Mis archivos" (custom uploads) and "Galería" (OAuth + DiceBear for avatar / presets for banner)
    - "Mis archivos" tab: renders `MediaGrid` + `MediaUploadZone` from `features/global/components/media/gallery/`; calls `getUserMediaAction` on mount; delete button per item calls `deleteMediaAction`
    - Avatar "Galería" tab: OAuth profile picture shown first (from `user.user_metadata.avatar_url`); followed by 30 DiceBear URLs generated client-side as `https://api.dicebear.com/9.x/{style}/svg?seed={email}` for 30 different styles; all shown in a grid for explicit selection
    - Banner "Galería" tab: 8 preset images from `BANNER_PRESETS`
    - Custom avatar upload limit: if `getUserMediaAction` returns 4+ items for `user-avatar` bucket, disable upload button and show inline warning message
    - Preview selected item with a confirm button; on confirm call the `onSelect` callback prop
    - Use `useTransition` for all async calls
    - Reuse `MediaGrid`, `MediaUploadZone` from existing `features/global/components/media/gallery/`; do NOT duplicate these components
  - [ ] 5.5 Create `features/profile/actions/update-avatar.action.ts`
    - Function: `updateAvatarAction(avatarUrl: string): Promise<ActionResponse<void>>`
    - Validate input with Yup (non-empty string, valid URL format)
    - Update `user.avatarUrl` via Prisma using the data layer pattern (`prisma` from `@/features/core`)
    - `revalidatePath('/profile')`
    - Wrap with `actionWrapper`
    - Export from `features/profile/actions/index.ts`
  - [ ] 5.6 Create `features/profile/actions/update-banner.action.ts`
    - Function: `updateBannerAction(bannerUrl: string): Promise<ActionResponse<void>>`
    - Same pattern as `updateAvatarAction` but for `bannerUrl`
    - `revalidatePath('/profile')`
    - Wrap with `actionWrapper`
    - Export from `features/profile/actions/index.ts`
  - [ ] 5.7 Wire `MediaSelectorDialog` into `features/profile/components/profile-header-visual.tsx`
    - Add avatar trigger: wrap the avatar element in a clickable area that opens `MediaSelectorDialog` with `mode="avatar"`; on select call `updateAvatarAction`
    - Add banner trigger: wrap the banner area in a clickable area that opens `MediaSelectorDialog` with `mode="banner"`; on select call `updateBannerAction`
    - For the `uploadMediaAction` integration: pass `uploadMediaAction` from `@/features/global/actions/media/upload-media.action.ts` as a prop or call it inside the dialog's upload zone handler; reuse as-is without modification
    - Use `useState` for open/close dialog state; use `useTransition` for confirm action
  - [ ] 5.8 Ensure avatar/banner tests pass
    - Run only the 2–4 tests written in 5.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 5.1 pass
- `MediaSelectorDialog` opens from avatar and banner triggers in `profile-header-visual.tsx`
- DiceBear preset grid shows 30 avatar options generated from user's email
- OAuth profile picture appears in "Galería" tab (user must explicitly select — not auto-applied)
- Custom upload limit warning shown when 4 avatars exist; upload button disabled
- Selected URL is saved to `user.avatarUrl` or `user.bannerUrl` via the respective action
- Existing `MediaGrid`, `MediaUploadZone`, `uploadMediaAction` reused without modification

---

### Facebook Compliance Callback

#### Task Group 6: Facebook Data-Deletion API Route + Public Status Page
**Dependencies:** Task Group 3 (deletion service)

- [ ] 6.0 Complete Facebook data-deletion compliance
  - [ ] 6.1 Write 2–4 focused tests for the Facebook callback
    - Verify the route returns 400 for a request with an invalid HMAC signature
    - Verify the route returns 200 with `{ url, confirmation_code }` for a valid signed request
    - Verify the deletion status page renders "pending" state for an unexecuted deletion log entry
    - Verify the deletion status page renders "completed" state for an `action: 'EXECUTE'` log entry
  - [ ] 6.2 Create `app/[locale]/api/auth/facebook/data-deletion/route.ts`
    - Export `POST` handler (Next.js Route Handler)
    - Parse `signed_request` from form body (base64url-encoded, dot-separated header + payload)
    - Verify HMAC-SHA256 signature using Node.js `crypto.createHmac('sha256', process.env.FACEBOOK_APP_SECRET)` — plain function, no `CryptoUtils` class
    - On invalid signature: return `NextResponse.json({ error: 'Invalid signature' }, { status: 400 })`
    - Extract Facebook user ID from decoded payload
    - Look up User by Facebook user ID (query `user_metadata` or a stored provider ID)
    - Call deletion service (`requestDeletionService`) directly — server-to-server, no OTP or password required
    - Create `UserDeletionLog` with `action: 'REQUEST'` and `additionalData: { source: 'facebook_callback' }`
    - Return `NextResponse.json({ url: 'https://lanzate.app/deletion-status?id={confirmation_code}', confirmation_code })`
  - [ ] 6.3 Create `app/[locale]/(public)/deletion-status/page.tsx`
    - Server component; no auth guard (public route)
    - Read `id` query param from `searchParams`
    - Query `UserDeletionLog` via Prisma for matching `confirmation_code` (store code in `additionalData` or a dedicated field)
    - Render pending status if log entry exists with `action: 'REQUEST'`
    - Render completed status if log entry exists with `action: 'EXECUTE'`
    - Render not-found state if no matching entry
    - Accessible to users who cannot log in (account may be deactivated)
  - [ ] 6.4 Add `FACEBOOK_APP_SECRET` to environment variable documentation (`.env.example` or similar)
  - [ ] 6.5 Ensure Facebook callback tests pass
    - Run only the 2–4 tests written in 6.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 6.1 pass
- Invalid HMAC signatures return 400
- Valid signed requests trigger deletion scheduling and return `{ url, confirmation_code }`
- Public `/deletion-status?id=xxx` page renders correct state without requiring auth
- HMAC verification uses `crypto.createHmac` directly (no class wrapper)

---

### Database Automation (Manual Setup)

#### Task Group 7: pg_cron SQL Migration File
**Dependencies:** Task Group 1 (User schema changes must be applied first)

- [ ] 7.0 Create pg_cron SQL file for auto-anonymization
  - [ ] 7.1 Create `supabase/migrations/add_deletion_cron.sql`
    - **Section 1 — Extension**: `CREATE EXTENSION IF NOT EXISTS pg_cron;` with comment explaining this requires Supabase Pro or self-hosted with pg_cron enabled
    - **Section 2 — Function**: PL/pgSQL function `anonymize_pending_deletions()`:
      - Find `User` rows where `deletionScheduledAt <= now()` and `isAnonymized = false`
      - Zero out PII fields: set `email` to a hashed placeholder, clear `name`, `phone`, and any other PII columns present in the schema
      - Set `isAnonymized = true`, `anonymizedAt = now()`, `accountLockedUntil = now() + interval '7 years'`
      - Insert `UserDeletionLog` row with `action = 'EXECUTE'` for each processed user
      - Use a loop (or single bulk update + insert) — no external service calls from PL/pgSQL
    - **Section 3 — Production cron** (commented-out block to uncomment in prod): `SELECT cron.schedule('anonymize-deletions', '0 3 * * *', 'SELECT anonymize_pending_deletions();');`
    - **Section 4 — Testing cron** (active block, comment says "disable in production"): `SELECT cron.schedule('anonymize-deletions-test', '* * * * *', 'SELECT anonymize_pending_deletions();');`
    - Include clear header comment: "Run this file manually via Supabase SQL Editor. Choose ONE schedule block per environment. Never run both blocks."
  - [ ] 7.2 Add note in spec or a code comment explaining how to unschedule: `SELECT cron.unschedule('anonymize-deletions');`
  - [ ] 7.3 No automated test for this group (manual SQL setup) — verify by reviewing the SQL file for syntax correctness

**Acceptance Criteria:**
- `supabase/migrations/add_deletion_cron.sql` file is created and well-commented
- The PL/pgSQL function correctly targets the camelCase column names from the Prisma schema (`"deletionScheduledAt"`, `"isAnonymized"`, etc. — Prisma uses quoted camelCase in PostgreSQL)
- Both production and testing schedule variants are present with clear comments indicating which to use in each environment
- File is ready to be pasted into Supabase SQL Editor without modification (except choosing the correct schedule block)

---

### Testing

#### Task Group 8: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–7

- [ ] 8.0 Review existing tests and fill critical gaps only
  - [ ] 8.1 Review tests from Task Groups 1–7
    - Review 2–4 tests from Task Group 1 (schema integrity)
    - Review 4–6 tests from Task Group 2 (OTP send/verify)
    - Review 4–6 tests from Task Group 3 (deletion actions)
    - Review 2–4 tests from Task Group 4 (countdown hook + container)
    - Review 2–4 tests from Task Group 5 (update actions + selector)
    - Review 2–4 tests from Task Group 6 (Facebook callback + status page)
    - Total existing tests: approximately 16–28 tests
  - [ ] 8.2 Identify critical coverage gaps for THIS feature only
    - Focus exclusively on gaps in: deletion flow, OTP flow, media selector, Facebook callback
    - Do NOT assess general app coverage
    - Prioritise end-to-end integration paths over additional unit tests
    - Candidate gaps to evaluate: full email/password deletion request → countdown → cancel cycle; OAuth OTP flow two-step sequence; banner preset selection and save; post-anonymization poll sign-out redirect
  - [ ] 8.3 Write up to 10 additional strategic tests to fill identified gaps
    - Maximum 10 new tests
    - Focus on integration points and critical user workflows
    - Do NOT add exhaustive edge-case or accessibility tests
  - [ ] 8.4 Run all feature-specific tests
    - Run only the tests from Task Groups 1–7 plus the new tests from 8.3
    - Expected total: approximately 26–38 tests
    - Do NOT run the entire application test suite
    - Verify all critical workflows pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 26–38 tests total)
- Critical user workflows covered: deletion request (both password and OTP paths), cancellation, countdown urgency levels, avatar/banner selection and save, Facebook callback HMAC validation
- No more than 10 additional tests added in 8.3
- Testing focused exclusively on this spec's feature requirements

---

## Execution Order

Recommended implementation sequence based on dependencies:

1. **Task Group 1** — Prisma migration (foundation for all DB-backed features)
2. **Task Group 2** — OTP utility (can run in parallel with Group 1 since `otp_codes` is a raw SQL migration; needed before deletion UI)
3. **Task Group 3** — Deletion core logic (depends on Group 1 for Prisma types; depends on Group 2 for OTP actions used in the modal)
4. **Task Group 4** — Deletion UI & route (depends on Group 3 for all three actions)
5. **Task Group 5** — Avatar/banner MediaSelector (depends on Group 1 for `avatarUrl`/`bannerUrl` fields; can be developed in parallel with Groups 3–4)
6. **Task Group 6** — Facebook callback (depends on Group 3 for deletion service; independent of Groups 4–5)
7. **Task Group 7** — pg_cron SQL file (depends on Group 1 for schema column names; write last to reference final column names)
8. **Task Group 8** — Test review & gap analysis (depends on all groups being complete)

### Parallelisation Notes

- Groups 1 and 2 can start simultaneously (different migration systems: Prisma vs raw SQL)
- Group 5 (avatar/banner) can be developed in parallel with Groups 3 and 4 once Group 1 is done
- Group 6 can be developed in parallel with Group 4 once Group 3 is done
- Group 7 can be written at any point after Group 1 is done; it is a manual-run file with no runtime dependencies on Groups 2–6
