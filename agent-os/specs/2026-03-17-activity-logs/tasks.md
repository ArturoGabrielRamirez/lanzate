# Task Breakdown: Activity Logs

## Overview
Total Tasks: 4 Task Groups
Feature: Non-blocking activity logging system for auth and store operations audit trail

## Task List

### Database & Infrastructure Layer

#### Task Group 1: Data Model, Migration, Constants, and Data Function
**Dependencies:** None

- [x] 1.0 Complete database and infrastructure layer
  - [x] 1.1 Write 2-8 focused tests for activity log infrastructure
    - Test `insertActivityLog` creates a log entry with all required fields (userId, action, entityType, entityId)
    - Test `insertActivityLog` creates a log entry with optional `details` field
    - Test `insertActivityLog` throws on missing required fields (e.g., null userId)
    - Test `ACTIVITY_ACTIONS` constants contain all expected action strings
    - Test `ENTITY_TYPES` constants contain `USER` and `STORE`
    - Limit to 2-8 highly focused tests maximum
  - [x] 1.2 Add `ActivityLog` model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `userId` (String, relation to User), `action` (String), `entityType` (String), `entityId` (String), `details` (String, optional), `createdAt` (DateTime, default now)
    - Use `@map` for snake_case column names: `user_id`, `entity_type`, `entity_id`, `created_at`
    - Use `@@map("activity_logs")` for the table name
    - Add relation: `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`
    - Add `activityLogs ActivityLog[]` to the existing `User` model relations
    - Add indexes on `userId`, `action`, and `entityType`
    - Follow existing schema conventions (see `PlanChangeLog`, `Order` models for reference)
  - [x] 1.3 Generate and run Prisma migration
    - Migration name: `add_activity_log_model`
    - Run `npx prisma migrate dev --name add_activity_log_model`
    - Verify migration applies cleanly
    - Verify `npx prisma generate` succeeds
  - [x] 1.4 Create activity log constants
    - Location: `features/global/constants/activity-log.constants.ts`
    - Define `ACTIVITY_ACTIONS` object with string constants:
      - `USER_SIGNUP`, `USER_LOGIN`, `USER_LOGOUT`, `PASSWORD_RESET_REQUEST`, `PASSWORD_RESET_COMPLETE`, `PROFILE_UPDATE`
      - `STORE_CREATED`, `STORE_DELETED`
    - Define `ENTITY_TYPES` object with string constants:
      - `USER`, `STORE`
    - Export both from `features/global/constants/index.ts`
  - [x] 1.5 Create `InsertActivityLogParams` type
    - Location: `features/global/types/activity-log.types.ts`
    - Fields: `userId` (string), `action` (string), `entityType` (string), `entityId` (string), `details` (string, optional)
    - Export from `features/global/types/index.ts`
  - [x] 1.6 Create `insertActivityLog` data function
    - Location: `features/global/data/insert-activity-log.data.ts`
    - Export async function `insertActivityLog(params: InsertActivityLogParams)`
    - Use `prisma.activityLog.create()` with the provided params
    - Do NOT wrap with `actionWrapper` (this is a data-layer function, not an action)
    - Return the created log entry
    - Errors propagate to the caller's try/catch (no internal error handling)
    - Reference: `backup/features/global/data/insert-log-entry.data.ts` for general approach, but simplify (drop `action_initiator`, use camelCase params, no `actionWrapper`)
  - [x] 1.7 Ensure infrastructure tests pass
    - Run ONLY the 2-8 tests written in 1.1
    - Verify migration ran successfully
    - Verify `insertActivityLog` creates records in the database
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-8 tests written in 1.1 pass
- `ActivityLog` model exists in Prisma schema with correct fields, indexes, and relations
- Migration `add_activity_log_model` applies cleanly
- `User` model has `activityLogs ActivityLog[]` relation
- `ACTIVITY_ACTIONS` and `ENTITY_TYPES` constants are exported from `features/global/constants`
- `InsertActivityLogParams` type is exported from `features/global/types`
- `insertActivityLog` creates a database record and returns it
- `insertActivityLog` does NOT use `actionWrapper`

---

### Auth Action Logging Layer

#### Task Group 2: Integrate Activity Logging into Auth Actions
**Dependencies:** Task Group 1

- [x] 2.0 Complete auth action logging integration
  - [x] 2.1 Write 2-8 focused tests for auth action logging
    - Test `handleSignupAction` calls `insertActivityLog` with `USER_SIGNUP` action after successful signup
    - Test `handleLoginAction` calls `insertActivityLog` with `USER_LOGIN` action after successful login
    - Test `handleLogoutAction` calls `insertActivityLog` with `USER_LOGOUT` action before signOut
    - Test `updateProfileAction` calls `insertActivityLog` with `PROFILE_UPDATE` action after successful update
    - Test that log failures do not cause the parent action to fail (fire-and-forget verification)
    - Limit to 2-8 highly focused tests maximum
  - [x] 2.2 Add logging to `handle-signup.action.ts`
    - Location: `features/auth/actions/handle-signup.action.ts`
    - After `createUserService` succeeds and before `revalidatePath`, add fire-and-forget log call
    - Log `ACTIVITY_ACTIONS.USER_SIGNUP` with `entityType: ENTITY_TYPES.USER`, `entityId: dbUser.id`, `userId: dbUser.id`
    - Place adjacent to existing email fire-and-forget block
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[handleSignupAction] Log error:', e) }`
  - [x] 2.3 Add logging to `handle-login.action.ts`
    - Location: `features/auth/actions/handle-login.action.ts`
    - After successful Supabase sign-in and before `revalidatePath`, add fire-and-forget log call
    - Retrieve database user via `getUserBySupabaseId(authData.user.id)` to get `dbUser.id`
    - Import `getUserBySupabaseId` from `@/features/auth/data`
    - Log `ACTIVITY_ACTIONS.USER_LOGIN` with `entityType: ENTITY_TYPES.USER`, `entityId: dbUser.id`, `userId: dbUser.id`
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[handleLoginAction] Log error:', e) }`
  - [x] 2.4 Add logging to `handle-logout.action.ts`
    - Location: `features/auth/actions/handle-logout.action.ts`
    - Before calling `supabase.auth.signOut()`, retrieve user identity via `getAuthUser()` and `getUserBySupabaseId()`
    - Import `getAuthUser` from `@/features/auth/utils` and `getUserBySupabaseId` from `@/features/auth/data`
    - After successful signOut, add fire-and-forget log call
    - Log `ACTIVITY_ACTIONS.USER_LOGOUT` with `entityType: ENTITY_TYPES.USER`, `entityId: dbUser.id`, `userId: dbUser.id`
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[handleLogoutAction] Log error:', e) }`
  - [x] 2.5 Add logging to `handle-reset-password-request.action.ts`
    - Location: `features/auth/actions/handle-reset-password-request.action.ts`
    - After successful Supabase `resetPasswordForEmail` call, attempt to find user by email
    - Import `findUserByEmail` from `@/features/auth/data`
    - Look up user: `const dbUser = await findUserByEmail(email)` -- if user is null, skip logging (avoid enumeration side-channels)
    - If user exists, add fire-and-forget log call
    - Log `ACTIVITY_ACTIONS.PASSWORD_RESET_REQUEST` with `entityType: ENTITY_TYPES.USER`, `entityId: dbUser.id`, `userId: dbUser.id`
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[handleResetPasswordRequestAction] Log error:', e) }`
  - [x] 2.6 Add logging to `handle-reset-password.action.ts`
    - Location: `features/auth/actions/handle-reset-password.action.ts`
    - After successful Supabase `updateUser` call, get the current authenticated user
    - Import `getAuthUser` from `@/features/auth/utils` and `getUserBySupabaseId` from `@/features/auth/data`
    - Retrieve `authUser` via `getAuthUser()`, then `dbUser` via `getUserBySupabaseId(authUser.id)`
    - Add fire-and-forget log call
    - Log `ACTIVITY_ACTIONS.PASSWORD_RESET_COMPLETE` with `entityType: ENTITY_TYPES.USER`, `entityId: dbUser.id`, `userId: dbUser.id`
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[handleResetPasswordAction] Log error:', e) }`
  - [x] 2.7 Add logging to `update-profile.action.ts`
    - Location: `features/auth/actions/update-profile.action.ts`
    - After `updateUserProfileService` succeeds and before `revalidatePath`, add fire-and-forget log call
    - `dbUser` is already available from the existing `requireAuth()` call
    - Log `ACTIVITY_ACTIONS.PROFILE_UPDATE` with `entityType: ENTITY_TYPES.USER`, `entityId: dbUser.id`, `userId: dbUser.id`
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[updateProfileAction] Log error:', e) }`
  - [x] 2.8 Ensure auth action logging tests pass
    - Run ONLY the 2-8 tests written in 2.1
    - Verify log calls are fire-and-forget (use `void`, wrapped in try/catch)
    - Verify log failures do not break the parent action
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-8 tests written in 2.1 pass
- All 6 auth actions include fire-and-forget `insertActivityLog` calls
- Log calls use constants from `ACTIVITY_ACTIONS` and `ENTITY_TYPES` (no magic strings)
- `handle-login.action.ts` retrieves `dbUser` via `getUserBySupabaseId` for the userId
- `handle-logout.action.ts` retrieves user identity before `signOut()`
- `handle-reset-password-request.action.ts` skips logging when email does not match a user
- `handle-reset-password.action.ts` retrieves authenticated user from Supabase session
- `update-profile.action.ts` reuses the existing `dbUser` from `requireAuth()`
- All log calls follow the exact pattern: `try { void insertActivityLog({...}) } catch (e) { console.error(...) }`
- No log failure can block or break any parent action

---

### Store Action Logging Layer

#### Task Group 3: Integrate Activity Logging into Store Actions
**Dependencies:** Task Group 1

- [x] 3.0 Complete store action logging integration
  - [x] 3.1 Write 2-8 focused tests for store action logging
    - Test `createStoreAction` calls `insertActivityLog` with `STORE_CREATED` action after successful store creation
    - Test `deleteStoreAction` calls `insertActivityLog` with `STORE_DELETED` action after successful store deletion
    - Test that log failures do not cause the parent action to fail (fire-and-forget verification)
    - Limit to 2-8 highly focused tests maximum
  - [x] 3.2 Add logging to `create-store.action.ts`
    - Location: `features/stores/actions/create-store.action.ts`
    - After `createStoreService` succeeds and before `revalidatePath`, add fire-and-forget log call
    - `dbUser` is already available from the existing `requireAuth()` call
    - `store.id` is available from the `createStoreService` return value
    - Log `ACTIVITY_ACTIONS.STORE_CREATED` with `entityType: ENTITY_TYPES.STORE`, `entityId: store.id`, `userId: dbUser.id`
    - Place adjacent to existing email fire-and-forget block
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[createStoreAction] Log error:', e) }`
  - [x] 3.3 Add logging to `delete-store.action.ts`
    - Location: `features/stores/actions/delete-store.action.ts`
    - After `deleteStoreService` succeeds and before `revalidatePath`, add fire-and-forget log call
    - `dbUser` is already available from the existing `getUserBySupabaseId` call
    - `storeId` is the function parameter
    - Log `ACTIVITY_ACTIONS.STORE_DELETED` with `entityType: ENTITY_TYPES.STORE`, `entityId: storeId`, `userId: dbUser.id`
    - Pattern: `try { void insertActivityLog({...}) } catch (e) { console.error('[deleteStoreAction] Log error:', e) }`
  - [x] 3.4 Ensure store action logging tests pass
    - Run ONLY the 2-8 tests written in 3.1
    - Verify log calls are fire-and-forget (use `void`, wrapped in try/catch)
    - Verify log failures do not break the parent action
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-8 tests written in 3.1 pass
- Both store actions include fire-and-forget `insertActivityLog` calls
- Log calls use constants from `ACTIVITY_ACTIONS` and `ENTITY_TYPES` (no magic strings)
- `create-store.action.ts` reuses the existing `dbUser` from `requireAuth()`
- `delete-store.action.ts` reuses the existing `dbUser` from `getUserBySupabaseId`
- All log calls follow the exact pattern: `try { void insertActivityLog({...}) } catch (e) { console.error(...) }`
- No log failure can block or break any parent action

---

### Integration & Verification Layer

#### Task Group 4: Test Review and Gap Analysis
**Dependencies:** Task Groups 1-3

- [x] 4.0 Review existing tests and fill critical gaps only
  - [x] 4.1 Review tests from Task Groups 1-3
    - Review the 2-8 tests written for infrastructure (Task 1.1)
    - Review the 2-8 tests written for auth action logging (Task 2.1)
    - Review the 2-8 tests written for store action logging (Task 3.1)
    - Total existing tests: approximately 6-24 tests
  - [x] 4.2 Analyze test coverage gaps for activity logs feature only
    - Identify critical workflows that lack test coverage
    - Focus ONLY on gaps related to this spec's feature requirements
    - Do NOT assess entire application test coverage
    - Prioritize integration points: does the full flow from action to database record work?
    - Check: are edge cases covered for `handle-reset-password-request` (no user found, skip logging)?
    - Check: is the fire-and-forget pattern verified for all actions (log error does not propagate)?
  - [x] 4.3 Write up to 10 additional strategic tests maximum
    - Add maximum of 10 new tests to fill identified critical gaps
    - Focus on integration and end-to-end workflows:
      - Test that `insertActivityLog` actually writes to the `activity_logs` table (integration test)
      - Test that the `ActivityLog` model relation to `User` works (can query logs by user)
      - Test that `handle-reset-password-request` does NOT call `insertActivityLog` when email is not found
      - Test that `handle-logout` retrieves user identity before signOut and logs correctly
      - Test that constants match the action strings used in log calls
    - Do NOT write comprehensive coverage for all scenarios
    - Skip edge cases, performance tests, and accessibility tests unless business-critical
  - [x] 4.4 Run feature-specific tests only
    - Run ONLY tests related to the activity logs feature (tests from 1.1, 2.1, 3.1, and 4.3)
    - Expected total: approximately 16-34 tests maximum
    - Do NOT run the entire application test suite
    - Verify all critical workflows pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 16-34 tests total)
- Critical workflows for activity logging are covered
- No more than 10 additional tests added when filling in testing gaps
- Testing focused exclusively on this spec's feature requirements
- Fire-and-forget pattern verified across all actions
- Edge cases for password reset request (no user) are covered

---

## Execution Order

Recommended implementation sequence:

1. **Database & Infrastructure Layer** (Task Group 1)
   - Create the Prisma model, migration, constants, types, and data function
   - This is the foundation all other groups depend on
   - Dependencies: None

2. **Auth Action Logging Layer** (Task Group 2) -- can run in parallel with Task Group 3
   - Hook `insertActivityLog` into all 6 auth server actions
   - Uses fire-and-forget pattern throughout
   - Dependencies: Task Group 1

3. **Store Action Logging Layer** (Task Group 3) -- can run in parallel with Task Group 2
   - Hook `insertActivityLog` into `create-store` and `delete-store` actions
   - Uses fire-and-forget pattern throughout
   - Dependencies: Task Group 1

4. **Integration & Verification Layer** (Task Group 4)
   - Review all tests, fill critical gaps, run full feature test suite
   - Dependencies: Task Groups 1-3

## Important Notes

### Testing Strategy

- Each task group (1-3) writes **2-8 focused tests maximum**
- Tests should cover **only critical behaviors**, not exhaustive coverage
- Test verification runs **ONLY the newly written tests**, not the entire suite
- Task Group 4 adds **maximum of 10 additional tests** to fill critical gaps
- Total expected tests: **approximately 16-34 tests** for the entire feature

### Architecture Patterns

- **Three-layer architecture**: Action -> Service -> Data (log function lives at the data layer)
- **Fire-and-forget pattern**: `try { void insertActivityLog({...}) } catch (e) { console.error(...) }` -- identical to the existing email send pattern
- **No `actionWrapper`**: The `insertActivityLog` data function does NOT use `actionWrapper`; it is called within actions that already have it
- **No classes**: Only exported functions (project convention)
- **Constants over magic strings**: Use `ACTIVITY_ACTIONS.USER_SIGNUP` not `'USER_SIGNUP'`
- **Cross-cutting location**: All activity log code lives in `features/global/` since it spans auth and stores

### Key Files Modified

**New files:**
- `prisma/migrations/[timestamp]_add_activity_log_model/migration.sql`
- `features/global/constants/activity-log.constants.ts`
- `features/global/types/activity-log.types.ts`
- `features/global/data/insert-activity-log.data.ts`

**Modified files:**
- `prisma/schema.prisma` (add `ActivityLog` model, add relation to `User`)
- `features/global/constants/index.ts` (export new constants)
- `features/global/types/index.ts` (export new type)
- `features/auth/actions/handle-signup.action.ts`
- `features/auth/actions/handle-login.action.ts`
- `features/auth/actions/handle-logout.action.ts`
- `features/auth/actions/handle-reset-password-request.action.ts`
- `features/auth/actions/handle-reset-password.action.ts`
- `features/auth/actions/update-profile.action.ts`
- `features/stores/actions/create-store.action.ts`
- `features/stores/actions/delete-store.action.ts`

### Technology Stack

- **Framework**: Next.js (App Router)
- **Language**: TypeScript
- **ORM**: Prisma
- **Database**: PostgreSQL (via Supabase)
- **Authentication**: Supabase Auth
- **Testing**: Vitest (project standard)

### Out of Scope

- Log viewer UI (no pages, components, or API routes for viewing logs)
- Product, billing, order, branch, or any other entity type logging
- Log retention, cleanup, or archival policies
- `STORE_UPDATED` logging (no update store action exists yet)
- Exporting, downloading, editing, or deleting log data
- Real-time log streaming or notifications
