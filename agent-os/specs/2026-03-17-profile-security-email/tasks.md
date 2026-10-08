# Task Breakdown: Email Change (Profile Security)

## Overview
Total Tasks: 8 task groups, each corresponding to one atomic commit.

## Task List

### Database Layer

#### Task Group 1: Prisma Migration -- EmailChangeRequest Model
**Dependencies:** None

- [x] 1.0 Complete EmailChangeRequest model and migration
  - [x] 1.1 Add `EmailChangeRequest` model to `prisma/schema.prisma`
    - Fields: `id` (String, cuid), `userId` (String, `@map("user_id")`), `oldEmail` (String, `@map("old_email")`), `newEmail` (String, `@map("new_email")`), `completed` (Boolean, default false), `cancelledAt` (DateTime?, `@map("cancelled_at")`), `completedAt` (DateTime?, `@map("completed_at")`), `expiresAt` (DateTime, `@map("expires_at")`), `createdAt` (DateTime, default now, `@map("created_at")`)
    - Note: This model does NOT have `updatedAt` since the spec omits it; records are immutable except for completion/cancellation flags
    - Relation: `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
    - Indexes: `@@index([userId])`, `@@index([completed])`
    - Table mapping: `@@map("email_change_requests")`
  - [x] 1.2 Add `emailChangeRequests EmailChangeRequest[]` relation on the `User` model
    - Add after existing `activityLogs` relation line (around line 85 in schema.prisma)
  - [x] 1.3 Generate Prisma migration
    - Run `bunx prisma migrate dev --create-only --name add_email_change_requests`
    - Review generated SQL
    - Ask user for approval before applying
    - After approval: `bunx prisma migrate dev` then `bunx prisma generate`

**Files created/modified:**
- `prisma/schema.prisma` -- add model and relation
- `prisma/migrations/[timestamp]_add_email_change_requests/migration.sql` -- auto-generated

**Acceptance Criteria:**
- Migration runs successfully
- `EmailChangeRequest` model accessible via Prisma client
- `user.emailChangeRequests` relation works
- Indexes exist on `userId` and `completed`

---

### Constants

#### Task Group 2: Activity Log Constants + Auth Messages
**Dependencies:** None (can run in parallel with Task Group 1)

- [x] 2.0 Complete all constant additions
  - [x] 2.1 Add activity log action constants to `features/global/constants/activity-log.constants.ts`
    - Add to `ACTIVITY_ACTIONS` object: `EMAIL_CHANGE_REQUEST: 'EMAIL_CHANGE_REQUEST'`, `EMAIL_CHANGE_CANCELLED: 'EMAIL_CHANGE_CANCELLED'`, `EMAIL_CHANGE_COMPLETED: 'EMAIL_CHANGE_COMPLETED'`
  - [x] 2.2 Add success message keys to `features/auth/constants/messages.ts`
    - Add to `AUTH_SUCCESS_MESSAGES`: `EMAIL_CHANGE_REQUEST: "auth.success.emailChangeRequest"`, `EMAIL_CHANGE_CANCELLED: "auth.success.emailChangeCancelled"`, `EMAIL_CHANGE_COMPLETED: "auth.success.emailChangeCompleted"`
  - [x] 2.3 Add error message keys to `features/auth/constants/messages.ts`
    - Add to `AUTH_ERROR_MESSAGES`: `EMAIL_CHANGE_ALREADY_PENDING: "auth.errors.emailChangeAlreadyPending"`, `EMAIL_CHANGE_NOT_FOUND: "auth.errors.emailChangeNotFound"`, `EMAIL_CHANGE_EXPIRED: "auth.errors.emailChangeExpired"`, `SAME_EMAIL: "auth.errors.sameEmail"`
  - [x] 2.4 Add validation message keys to `features/auth/constants/messages.ts`
    - Add to `AUTH_VALIDATION_MESSAGES`: `NEW_EMAIL_REQUIRED: "auth.validation.email.newRequired"`, `SAME_EMAIL: "auth.validation.email.sameEmail"`

**Files modified:**
- `features/global/constants/activity-log.constants.ts`
- `features/auth/constants/messages.ts`

**Acceptance Criteria:**
- All three `EMAIL_CHANGE_*` activity actions are exported from `ACTIVITY_ACTIONS`
- All success, error, and validation message keys are exported from their respective objects
- All values are i18n translation key strings (not hardcoded user-facing text)

---

### Schema

#### Task Group 3: Email Change Validation Schema
**Dependencies:** Task Group 2 (needs `AUTH_VALIDATION_MESSAGES` keys)

- [x] 3.0 Complete email change schema
  - [x] 3.1 Add `emailChangeSchema` to `features/auth/schemas/auth.schema.ts`
    - Fields: `newEmail` (reuse `emailField.required(AUTH_VALIDATION_MESSAGES.NEW_EMAIL_REQUIRED)`), `currentPassword` (yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED))
    - Pattern: follow `changePasswordSchema` composition style
  - [x] 3.2 Export inferred type `EmailChangeInput` from `auth.schema.ts`
    - `export type EmailChangeInput = yup.InferType<typeof emailChangeSchema>;`
  - [x] 3.3 Add `createEmailChangeSchema` factory to `features/auth/schemas/schemaFactory.ts`
    - Follow `createChangePasswordSchema` pattern: return `yup.object({...})` using `createEmailField().required(...)` and `yup.string().required(...)`
    - Export `EmailChangeInput` type from schema factory (re-export from `auth.schema`)

**Files modified:**
- `features/auth/schemas/auth.schema.ts`
- `features/auth/schemas/schemaFactory.ts`

**Acceptance Criteria:**
- `emailChangeSchema` validates `newEmail` (email format, lowercase, trimmed, required) and `currentPassword` (string, required)
- `EmailChangeInput` type is correctly inferred and exported
- `createEmailChangeSchema` factory returns a fresh schema instance for client-side use

---

### Data Layer

#### Task Group 4: Data Functions for EmailChangeRequest
**Dependencies:** Task Group 1 (needs Prisma model)

- [x] 4.0 Complete data layer functions
  - [x] 4.1 Create `features/auth/data/createEmailChangeRequest.data.ts`
    - Export `createEmailChangeRequestData(params)` function
    - Pure Prisma `prisma.emailChangeRequest.create({ data: {...} })`
    - Params: `userId`, `oldEmail`, `newEmail`, `expiresAt`
    - Import `prisma` from `@/lib/prisma`
    - Follow `insertActivityLog` pattern (pure data, no business logic)
  - [x] 4.2 Create `features/auth/data/findActiveEmailChangeRequest.data.ts`
    - Export `findActiveEmailChangeRequestData(userId: string)` function
    - Query: `prisma.emailChangeRequest.findFirst({ where: { userId, completed: false, cancelledAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } })`
    - Returns `EmailChangeRequest | null`
  - [x] 4.3 Create `features/auth/data/updateEmailChangeRequest.data.ts`
    - Export `updateEmailChangeRequestData(id: string, data: Partial<Pick<EmailChangeRequest, 'completed' | 'completedAt' | 'cancelledAt'>>)` function
    - Pure Prisma `prisma.emailChangeRequest.update({ where: { id }, data })`
    - Used by actions to mark completed or cancelled
  - [x] 4.4 Update barrel export in `features/auth/data/index.ts`
    - Add exports for all three new data functions

**Files created:**
- `features/auth/data/createEmailChangeRequest.data.ts`
- `features/auth/data/findActiveEmailChangeRequest.data.ts`
- `features/auth/data/updateEmailChangeRequest.data.ts`

**Files modified:**
- `features/auth/data/index.ts`

**Acceptance Criteria:**
- All three data functions are pure Prisma calls with no business logic
- `findActiveEmailChangeRequestData` correctly filters: `completed: false`, `cancelledAt: null`, `expiresAt > now`
- All functions are exported from the barrel index

---

### Server Actions

#### Task Group 5: Server Actions for Email Change
**Dependencies:** Task Groups 2, 3, 4 (needs constants, schema, data functions)

- [x] 5.0 Complete all three server actions
  - [x] 5.1 Create `features/auth/actions/handle-request-email-change.action.ts`
    - `'use server'` directive
    - Export `handleRequestEmailChangeAction(input: EmailChangeInput)`
    - Wrap in `actionWrapper(async () => { ... })`
    - Steps inside wrapper:
      1. Validate input with `emailChangeSchema.validate(input)`
      2. Call `requireAuth()` to get `authUser` and `dbUser`
      3. Create Supabase client via `createClient()`
      4. Reauthenticate: `supabase.auth.signInWithPassword({ email: authUser.email!, password: currentPassword })` -- throw `AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS` on error
      5. Check `newEmail !== authUser.email` -- throw `AUTH_ERROR_MESSAGES.SAME_EMAIL` if same
      6. Check no active request: call `findActiveEmailChangeRequestData(dbUser.id)` -- throw `AUTH_ERROR_MESSAGES.EMAIL_CHANGE_ALREADY_PENDING` if found
      7. Call `supabase.auth.updateUser({ email: newEmail })` -- throw `AUTH_ERROR_MESSAGES.GENERIC_ERROR` on error
      8. Call `createEmailChangeRequestData({ userId: dbUser.id, oldEmail: authUser.email!, newEmail, expiresAt: new Date(Date.now() + 60 * 60 * 1000) })`
      9. Fire-and-forget activity log: `void insertActivityLog({ userId: dbUser.id, action: ACTIVITY_ACTIONS.EMAIL_CHANGE_REQUEST, entityType: ENTITY_TYPES.USER, entityId: dbUser.id })`
      10. `revalidatePath('/profile/security/email')`
      11. Return `formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_REQUEST, null)`
    - Follow `handleChangePasswordAction` pattern exactly for structure, imports, JSDoc
  - [x] 5.2 Create `features/auth/actions/handle-check-email-change-status.action.ts`
    - `'use server'` directive
    - Export `handleCheckEmailChangeStatusAction()`
    - Wrap in `actionWrapper(async () => { ... })`
    - Steps:
      1. Call `requireAuth()` to get `authUser` and `dbUser`
      2. Call `findActiveEmailChangeRequestData(dbUser.id)` -- note: this already filters out expired requests
      3. If no pending request: return `formatSuccess(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_NOT_FOUND, null)` (early return, no error)
      4. Find the raw pending request (including potentially expired) for expiration handling: query `prisma.emailChangeRequest.findFirst` with `completed: false, cancelledAt: null` only (no expiresAt filter). If `expiresAt < now`, call `updateEmailChangeRequestData(id, { cancelledAt: new Date() })` and return expired status with `AUTH_ERROR_MESSAGES.EMAIL_CHANGE_EXPIRED`
      5. Completion detection: if `authUser.email === pendingRequest.newEmail` AND `authUser.new_email` is null/undefined, then mark complete: `updateEmailChangeRequestData(id, { completed: true, completedAt: new Date() })`, call `updateUserData(dbUser.id, { email: pendingRequest.newEmail })` to sync DB user, fire-and-forget `EMAIL_CHANGE_COMPLETED` activity log, return `formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED, null)`
      6. If not complete: return pending status message
      7. `revalidatePath('/profile/security/email')`
  - [x] 5.3 Create `features/auth/actions/handle-cancel-email-change.action.ts`
    - `'use server'` directive
    - Export `handleCancelEmailChangeAction()`
    - Wrap in `actionWrapper(async () => { ... })`
    - Steps:
      1. Call `requireAuth()` to get `dbUser`
      2. Call `findActiveEmailChangeRequestData(dbUser.id)` -- throw `AUTH_ERROR_MESSAGES.EMAIL_CHANGE_NOT_FOUND` if not found
      3. Call `updateEmailChangeRequestData(pendingRequest.id, { cancelledAt: new Date() })`
      4. Fire-and-forget `EMAIL_CHANGE_CANCELLED` activity log
      5. `revalidatePath('/profile/security/email')`
      6. Return `formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_CANCELLED, null)`
  - [x] 5.4 Update barrel export in `features/auth/actions/index.ts`
    - Add exports for all three new actions

**Files created:**
- `features/auth/actions/handle-request-email-change.action.ts`
- `features/auth/actions/handle-check-email-change-status.action.ts`
- `features/auth/actions/handle-cancel-email-change.action.ts`

**Files modified:**
- `features/auth/actions/index.ts`

**Acceptance Criteria:**
- All three actions use `actionWrapper` for consistent error handling
- `handleRequestEmailChangeAction` reauthenticates before calling Supabase
- `handleCheckEmailChangeStatusAction` correctly detects completion by comparing `authUser.email === newEmail` and `authUser.new_email === null`
- `handleCancelEmailChangeAction` marks the request as cancelled without revoking tokens
- All actions fire-and-forget activity logs
- All actions revalidate `/profile/security/email`

---

### UI Components

#### Task Group 6: UI Components (Form, Pending Status, Page Content)
**Dependencies:** Task Groups 4, 5 (needs data functions and actions)

- [x] 6.0 Complete all email change UI components
  - [x] 6.1 Create `features/auth/components/EmailChangeForm.tsx`
    - `"use client"` directive
    - Follow `ChangePasswordForm` pattern exactly
    - Import `createEmailChangeSchema` from `schemaFactory`, `EmailChangeInput` type
    - Import `handleRequestEmailChangeAction` from actions
    - Use `Form<EmailChangeInput>` with `yupResolver(createEmailChangeSchema())`
    - Two `InputField` components: `newEmail` (type email, `Mail` icon from lucide-react) and `currentPassword` (type password, `LockIcon`)
    - Use `useTranslations('auth.security.email.form')` for all labels, placeholders, tooltips, messages
    - Props: none (self-contained like `ChangePasswordForm`)
  - [x] 6.2 Create `features/auth/components/EmailChangePendingStatus.tsx`
    - `"use client"` directive
    - Props: `oldEmail: string`, `newEmail: string`, `expiresAt: string` (ISO date string) -- define props interface in `features/auth/types/components.ts`
    - Use `useTranslations('auth.security.email.pending')` for all text
    - Display `oldEmail` and `newEmail` from props
    - Two step indicators, both shown as "pending" (do NOT show intermediate "1 of 2" state)
    - "Verificar estado" button: calls `handleCheckEmailChangeStatusAction()` inside `useTransition`, then `useRouter().refresh()` to re-render server component
    - "Cancelar" button: calls `handleCancelEmailChangeAction()` inside `useTransition`, then `useRouter().refresh()`
    - Show expiration countdown or time remaining (compute from `expiresAt` prop)
    - Use `useToast` for success/error feedback from action results
    - Use shadcn/ui components: `Button`, `Card`/`CardContent`
  - [x] 6.3 Create `features/auth/components/EmailChangePageContent.tsx`
    - Async server component (no `"use client"`)
    - Follow `SecurityPageContent` pattern
    - Steps:
      1. Call `requireAuth()` to get `authUser` and `dbUser`
      2. Call `findActiveEmailChangeRequestData(dbUser.id)` to check for pending request
      3. If pending request found: also run completion detection logic (call `handleCheckEmailChangeStatusAction` to auto-detect if both emails confirmed) -- this handles the case where user navigates to the page after both confirmations
      4. Use `getTranslations('auth.security.email')` for i18n
      5. Render heading and description text
      6. Conditionally render: `EmailChangeForm` if no active request, `EmailChangePendingStatus` if one exists (pass `oldEmail`, `newEmail`, `expiresAt` as props)
    - Wrap content in `<div className="space-y-6">` and form in `<div className="max-w-md">`
  - [x] 6.4 Add `EmailChangePendingStatusProps` to `features/auth/types/components.ts`
    - Interface with `oldEmail: string`, `newEmail: string`, `expiresAt: string`
  - [x] 6.5 Update barrel export in `features/auth/components/index.ts`
    - Add exports for `EmailChangeForm`, `EmailChangePendingStatus`, `EmailChangePageContent`

**Files created:**
- `features/auth/components/EmailChangeForm.tsx`
- `features/auth/components/EmailChangePendingStatus.tsx`
- `features/auth/components/EmailChangePageContent.tsx`

**Files modified:**
- `features/auth/types/components.ts` -- add `EmailChangePendingStatusProps`
- `features/auth/components/index.ts` -- add exports

**Acceptance Criteria:**
- `EmailChangeForm` follows the `ChangePasswordForm` pattern with `Form` + `InputField` + `yupResolver`
- `EmailChangePendingStatus` has "Verificar estado" and "Cancelar" buttons using `useTransition`
- `EmailChangePageContent` conditionally renders form vs. pending status based on active request
- Props interface is defined in types directory, not in component file
- All user-facing text uses `useTranslations`/`getTranslations`

---

### Page + Sidebar + i18n

#### Task Group 7: Page Route, Sidebar Navigation, and i18n Keys
**Dependencies:** Task Group 6 (needs `EmailChangePageContent` component)

- [x] 7.0 Complete page, sidebar, and translations
  - [x] 7.1 Create `app/[locale]/(private)/profile/security/email/page.tsx`
    - Follow existing `app/[locale]/(private)/profile/security/page.tsx` pattern exactly
    - Import `EmailChangePageContent` from `@/features/auth/components`
    - Wrap in `<Suspense>` boundary
    - Default export `ProfileSecurityEmailPage` function
  - [x] 7.2 Fix sidebar Password active state in `features/profile/components/profile-admin-sidebar.tsx`
    - Line 61: change `active: true` to `active: subSegment === ''`
    - This ensures Password is only active when on `/profile/security` (not on sub-routes)
  - [x] 7.3 Add Email nav item to sidebar security sub-nav
    - Insert between Password (line 61) and 2FA (line 62):
    - `{ icon: <Mail className="size-4.5" />, label: t('email'), href: \`${profileBase}/security/email\`, active: subSegment === 'email' }`
    - `Mail` icon is already imported (line 17 of the sidebar file)
    - Final order: Password, Email, 2FA, Sessions
  - [x] 7.4 Add i18n translation keys to `messages/es.json`
    - Add under `auth.security.email` namespace:
      - `title`, `description`
      - `form.fields.newEmail.label`, `form.fields.newEmail.placeholder`, `form.fields.newEmail.tooltip`
      - `form.fields.currentPassword.label`, `form.fields.currentPassword.placeholder`, `form.fields.currentPassword.tooltip`
      - `form.actions.submit`
      - `form.messages.success`, `form.messages.loading`
      - `pending.title`, `pending.description`
      - `pending.steps.oldEmail`, `pending.steps.newEmail`
      - `pending.status.pending`, `pending.status.confirmed`
      - `pending.actions.verify`, `pending.actions.cancel`
      - `pending.expiration`
    - Add sidebar key: `profile.sidebar.email`
    - Add success message translations: `auth.success.emailChangeRequest`, `auth.success.emailChangeCancelled`, `auth.success.emailChangeCompleted`
    - Add error message translations: `auth.errors.emailChangeAlreadyPending`, `auth.errors.emailChangeNotFound`, `auth.errors.emailChangeExpired`, `auth.errors.sameEmail`
    - Add validation translations: `auth.validation.email.newRequired`, `auth.validation.email.sameEmail`
  - [x] 7.5 Add i18n translation keys to `messages/en.json`
    - Mirror all keys from 7.4 with English translations

**Files created:**
- `app/[locale]/(private)/profile/security/email/page.tsx`

**Files modified:**
- `features/profile/components/profile-admin-sidebar.tsx` (lines 61-63)
- `messages/es.json`
- `messages/en.json`

**Acceptance Criteria:**
- `/profile/security/email` route renders `EmailChangePageContent` in Suspense
- Sidebar Password item is only active on `/profile/security` (not sub-routes)
- Sidebar Email item appears between Password and 2FA, active on `/profile/security/email`
- All i18n keys exist in both `es.json` and `en.json`
- No hardcoded user-facing strings

---

### Testing

#### Task Group 8: Focused Tests
**Dependencies:** Task Groups 1-7

- [x] 8.0 Write focused tests for critical paths
  - [x] 8.1 Write 2-3 schema validation tests in `__tests__/features/auth/schemas/email-change-schema.test.ts`
    - Test: valid input passes validation (correct email + password present)
    - Test: missing newEmail fails with correct validation key
    - Test: missing currentPassword fails with correct validation key
    - Mock nothing -- schemas are pure yup objects
  - [x] 8.2 Write 3-4 action tests in `__tests__/features/auth/actions/email-change-actions.test.ts`
    - Test: `handleRequestEmailChangeAction` throws when same email is provided
    - Test: `handleRequestEmailChangeAction` throws when active request already exists
    - Test: `handleCancelEmailChangeAction` throws when no active request found
    - Test: `handleCheckEmailChangeStatusAction` detects completion when `authUser.email === newEmail` and `new_email` is null
    - Mock: `requireAuth`, `createClient`, `findActiveEmailChangeRequestData`, `createEmailChangeRequestData`, `updateEmailChangeRequestData`, `updateUserData`, `insertActivityLog`, `revalidatePath`
  - [x] 8.3 Write 1-2 pending status detection logic tests in `__tests__/features/auth/actions/email-change-status-detection.test.ts`
    - Test: expired request gets marked as cancelled
    - Test: pending (not yet complete) request returns pending status
    - Mock: same as 8.2
  - [x] 8.4 Run all email-change tests only
    - Run: `bun test __tests__/features/auth/schemas/email-change-schema.test.ts __tests__/features/auth/actions/email-change-actions.test.ts __tests__/features/auth/actions/email-change-status-detection.test.ts`
    - Expected: 6-9 tests pass
    - Do NOT run the entire test suite

**Files created:**
- `__tests__/features/auth/schemas/email-change-schema.test.ts`
- `__tests__/features/auth/actions/email-change-actions.test.ts`
- `__tests__/features/auth/actions/email-change-status-detection.test.ts`

**Acceptance Criteria:**
- All 6-9 tests pass
- Tests cover: schema validation, same-email rejection, duplicate request prevention, cancellation guard, completion detection, expiration handling
- Tests mock all external dependencies (Supabase, Prisma, requireAuth)
- No more than 9 tests total

---

## Execution Order

Recommended implementation sequence (each group = one atomic commit):

```
1. Task Group 1: Prisma Migration       (no dependencies)
2. Task Group 2: Constants               (no dependencies, can parallel with 1)
3. Task Group 3: Schema                  (depends on 2)
4. Task Group 4: Data Functions          (depends on 1)
5. Task Group 5: Server Actions          (depends on 2, 3, 4)
6. Task Group 6: UI Components           (depends on 4, 5)
7. Task Group 7: Page + Sidebar + i18n   (depends on 6)
8. Task Group 8: Tests                   (depends on 1-7)
```

Groups 1 and 2 can be implemented in parallel. All others are sequential.
