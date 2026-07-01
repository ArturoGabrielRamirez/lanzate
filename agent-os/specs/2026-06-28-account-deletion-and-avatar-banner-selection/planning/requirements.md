# Requirements: Account Deletion & Avatar/Banner Selection

## Overview

Two related account-management features:
1. **Deferred account deletion** — 30-day grace period, cancellation, OTP confirmation, pg_cron auto-execution, Facebook data deletion callback
2. **Avatar/banner selection** — DiceBear presets, OAuth image reuse, custom upload, banner presets

---

## Feature 1: Deferred Account Deletion

### Placement
- New dedicated sidebar entry in the profile section: "Danger Zone" at `/profile/danger`
- Kept separate and prominent — not nested under Security

### Deletion Request Flow

#### For users with a password (email/password signup):
1. User clicks "Eliminar cuenta" in Danger Zone
2. Modal asks for: deletion reason (min 10 chars) + password confirmation
3. On submit: schedule deletion for 30 days from now (rounded to next hour for cron sync)
4. Countdown UI shown immediately

#### For OAuth-only users (Google, no password set):
1. User clicks "Eliminar cuenta"
2. Modal asks for: deletion reason + email address (typed manually)
3. On email submit: send OTP code to that email via Resend
4. Second step: enter OTP to confirm
5. On valid OTP: schedule deletion
- This OTP flow must be implemented as a reusable pattern (future use: critical operations, email change confirmation, etc.)

### Grace Period
- **Production:** 30 days
- **Testing/dev:** 2 minutes
- Configurable via `DELETION_CONFIG` constants file

### Countdown UI
- Shows days / hours / minutes remaining
- Color urgency system:
  - > 14 days: neutral/blue
  - 7–14 days: yellow
  - 1–7 days: orange
  - < 1 day: red
  - Last 60 minutes: critical red alert
- Button "Cancelar eliminación" always visible during grace period

### Cancellation
- User clicks "Cancelar eliminación" → modal asks optional reason
- No password re-entry required for cancellation
- Clears all deletion fields, account returns to normal
- Logs cancellation in UserDeletionLog

### Auto-execution (pg_cron)
- Supabase pg_cron job runs daily at 3 AM (production) / every minute (testing)
- Finds users where `deletionScheduledAt <= now()` and `isAnonymized = false`
- Anonymizes PII: zeroes out email, name, phone, etc. Sets `isAnonymized = true`
- Sets `accountLockedUntil = now() + 7 years` (GDPR legal retention)
- Creates UserDeletionLog entry with action `EXECUTE`
- SQL migration file included in spec for manual setup in Supabase SQL Editor

### Post-deletion session handling
- Frontend polls deletion status while session active
- On account anonymized: clear all auth cookies, localStorage, sessionStorage
- Redirect to `/login?message=account_deleted` after 3 seconds

### Database changes (Prisma migration)
Fields to add to `User` model:
```
deletionRequestedAt     DateTime?
deletionScheduledAt     DateTime?
deletionReason          String?
deletionIpAddress       String?
deletionUserAgent       String?
isDeletionCancelled     Boolean   @default(false)
deletionCancelledAt     DateTime?
deletionCancelledReason String?
isAnonymized            Boolean   @default(false)
anonymizedAt            DateTime?
accountLockedUntil      DateTime?
```

New model:
```
UserDeletionLog {
  id             Int      @id @default(autoincrement())
  userId         Int
  action         String   // REQUEST, CANCEL, EXECUTE
  reason         String?
  ipAddress      String?
  userAgent      String?
  additionalData Json?
  createdAt      DateTime @default(now())
  user           User     @relation(fields: [userId], references: [id])
}
```

### Reference implementation
- Port from `backup/features/account/` — actions, hooks, utils, components
- Adapt to new app conventions: functions not classes, types in types/, actions via actionWrapper

---

## Feature 2: Facebook Data Deletion Callback

### Endpoint
- `POST /api/auth/facebook/data-deletion`
- Receives Facebook signed request with user's Facebook ID
- Triggers deletion scheduling for that user
- Returns: `{ url: "https://lanzate.app/deletion-status?id=xxx", confirmation_code: "xxx" }`

### Status page
- Public page `/deletion-status` (no auth required)
- Query param: `?id=confirmation_code`
- Shows: pending / completed status of deletion request
- Accessible to users who can't log in (account may be deactivated)

### Notes
- Facebook requires this for any app that has used Facebook Login
- Full FB Login integration deferred to its own branch — this is compliance-only

---

## Feature 3: Avatar Selection

### Sources (in order shown in UI)
1. **Current avatar** — shown first if one is set
2. **OAuth image** — Google/Facebook profile picture (if user signed up via OAuth); user must explicitly select it, not auto-applied
3. **DiceBear presets** — 30 styles generated with user's email as seed; saved as CDN URL directly (no re-upload to storage)
4. **Custom uploads** — user's own uploaded images (max 4 stored simultaneously)

### Custom upload limit
- Max 4 custom avatars stored at once
- If user tries to upload a 5th: show warning "Alcanzaste el límite de 4 avatares. Eliminá uno antes de subir otro."
- No auto-deletion of oldest — user chooses what to delete

### UI (MediaSelector component)
- Two tabs: "Mis archivos" (custom uploads) and "Galería" (OAuth + DiceBear)
- Preview on selection with confirm button
- Delete button on custom uploads
- Upload button for new custom image
- Port from `backup/features/global/components/media-selector/` and adapt to new styles

### Action
- Use existing `features/global/actions/media/upload-media.action.ts` (already supports `user-avatar` type)
- Save selected URL to new `avatarUrl` field on User

### Database changes
Add to `User` model:
```
avatarUrl   String?
```

---

## Feature 4: Banner Selection

### Sources
1. **Current banner** — shown first if one is set
2. **Custom uploads** — user's own uploaded images (no limit)
3. **8 preset banners** — curated to cover diverse aesthetics/personalities:
   - Minimalist concrete texture (urban/industrial)
   - Abstract gradient mesh (vibrant/creative)
   - Aerial city lights at night (urban/modern)
   - Dense forest path with fog (moody/nature)
   - Geometric low-poly pattern (tech/design)
   - Sunlit terracotta architecture (warm/mediterranean)
   - Dark ink wash on paper (artistic/zen)
   - Blurred bokeh lights (soft/romantic)

### UI
- Same MediaSelector component as avatar (different layout: wider aspect ratio)
- Tab: "Mis archivos" + "Galería" (presets)
- Upload custom banner

### Action
- Use existing `features/global/actions/media/upload-media.action.ts` (already supports `user-banner` type)
- Save to new `bannerUrl` field on User

### Database changes
Add to `User` model:
```
bannerUrl   String?
```

---

## OTP Verification — Reusable Pattern

The OTP flow built for OAuth-user deletion confirmation must be extracted as a reusable utility:
- `features/auth/actions/send-otp.action.ts` — generates and emails OTP code
- `features/auth/actions/verify-otp.action.ts` — validates submitted code
- OTP stored temporarily (Redis or Supabase table with TTL, ~10 minutes)
- 6-digit numeric code
- Reusable for: account deletion (OAuth users), future critical operations

---

## Technical Constraints

- All components follow new app conventions: functions only, no classes
- Types in `types/` files, never inline
- Components call actions only, never services/data directly
- Imports with `@/` prefix
- Commits: fix / feature / refactor prefixes only
- Reference backup for logic, reference new app for patterns and style
- No mockups provided — follow new app's layout and dark theme

---

## pg_cron Setup Instructions (manual, Supabase SQL Editor)

Include in spec a `supabase/migrations/add_deletion_cron.sql` file with:
1. Enable pg_cron extension
2. Create anonymization PL/pgSQL function
3. Schedule nightly cron job at 3 AM
4. Include testing mode variant (every minute)
With clear comments on what to run in which environment.
