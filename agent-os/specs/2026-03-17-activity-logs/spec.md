# Specification: Activity Logs

## Goal
Implement a non-blocking activity logging system that records auth and store operations as an audit trail, using a new Prisma model and a fire-and-forget data function integrated into existing server actions.

## User Stories
- As a platform operator, I want an audit trail of auth and store operations so that I can track user activity for debugging and accountability
- As a developer, I want a simple, reusable log function so that I can add activity logging to any server action without blocking the main operation

## Specific Requirements

**ActivityLog Prisma Model**
- Create a new `ActivityLog` model in `prisma/schema.prisma` (no existing log model exists in the current schema)
- Fields: `id` (cuid), `userId` (relation to User), `action` (String), `entityType` (String), `entityId` (String), `details` (optional String), `createdAt` (DateTime, default now)
- Use `@map("activity_logs")` for the table name and snake_case column mapping consistent with existing models
- Add indexes on `userId`, `action`, and `entityType` for query performance
- Add a relation from User to ActivityLog (add `activityLogs ActivityLog[]` to User model)
- Generate and apply a Prisma migration named `add_activity_log_model`

**Activity Log Data Function**
- Create `features/global/data/insert-activity-log.data.ts` exporting an async function `insertActivityLog`
- Accept a typed parameter object: `{ userId, action, entityType, entityId, details? }`
- Define a TypeScript type `InsertActivityLogParams` in `features/global/types` for the function parameters
- Use `prisma.activityLog.create()` directly without wrapping in `actionWrapper` (this is a data-layer function, not an action)
- Return the created log entry; errors are handled by the caller's try/catch

**Fire-and-Forget Integration Pattern**
- Call `insertActivityLog` using the same fire-and-forget pattern already established for emails: `try { void insertActivityLog({...}) } catch (e) { console.error(...) }`
- Log failures must never block or break the parent server action
- Place the log call after the main operation succeeds but before the return statement, alongside existing fire-and-forget email calls

**Auth Event Logging**
- `handle-signup.action.ts`: log `USER_SIGNUP` with entityType `USER` and entityId set to the newly created `dbUser.id`
- `handle-login.action.ts`: log `USER_LOGIN` with entityType `USER`; retrieve `dbUser` via `getUserBySupabaseId` to get the database user ID
- `handle-logout.action.ts`: log `USER_LOGOUT` with entityType `USER`; retrieve user identity before calling `supabase.auth.signOut()`
- `handle-reset-password-request.action.ts`: log `PASSWORD_RESET_REQUEST` with entityType `USER`; userId may be null if email does not match a user (skip logging in that case to avoid enumeration side-channels)
- `handle-reset-password.action.ts`: log `PASSWORD_RESET_COMPLETE` with entityType `USER`; get the current authenticated user from Supabase session
- `update-profile.action.ts`: log `PROFILE_UPDATE` with entityType `USER` and entityId set to `dbUser.id`

**Store Event Logging**
- `create-store.action.ts`: log `STORE_CREATED` with entityType `STORE` and entityId set to the created store's ID
- `delete-store.action.ts`: log `STORE_DELETED` with entityType `STORE` and entityId set to the deleted store's ID
- No store update action currently exists; skip `STORE_UPDATED` logging for now

**Action Constants**
- Define activity action string constants (e.g., `ACTIVITY_ACTIONS.USER_SIGNUP`) in `features/global/constants` to avoid magic strings
- Define entity type string constants (e.g., `ENTITY_TYPES.USER`, `ENTITY_TYPES.STORE`) in the same location

## Visual Design

No visual assets provided. This spec is backend-only with no UI components.

## Existing Code to Leverage

**backup/features/global/data/insert-log-entry.data.ts**
- Previous implementation used `prisma.actionLog.create()` with fields: action, entity_id, entity_type, details, action_initiator, user_id
- This model no longer exists in the current Prisma schema; a new `ActivityLog` model must be created
- The function signature and field structure should be simplified (drop `action_initiator`, use camelCase params)
- Reuse the general approach: a simple exported async function that does a single Prisma create

**Fire-and-forget pattern in existing actions**
- `handle-signup.action.ts`, `create-store.action.ts`, and `handle-reset-password-request.action.ts` all use `try { void sendEmail({...}) } catch (e) { console.error(...) }`
- Replicate this exact pattern for activity log calls
- Place log calls adjacent to existing email fire-and-forget blocks

**actionWrapper in features/global/utils/action-wrapper.ts**
- All server actions already use `actionWrapper` for error handling
- The log data function itself should NOT use `actionWrapper`; it is called within actions that already have it
- The wrapper handles Prisma errors, Yup validation errors, and redirect errors

**features/global/data/ directory**
- Currently contains `get-user-store.data.ts` as the only data file in the global feature
- New `insert-activity-log.data.ts` follows the same co-location pattern for cross-cutting data functions

**User model and relations in prisma/schema.prisma**
- User model already has relations to stores, subscription, aiUsage, orders, reviews
- Add `activityLogs ActivityLog[]` relation to keep the pattern consistent
- Use the same `@map` and `@@map` conventions (snake_case table/column names, camelCase in Prisma)

## Out of Scope
- Log viewer UI (no pages, components, or API routes for viewing logs)
- Product operation logs (e.g., product created, updated, deleted)
- Billing and subscription operation logs
- Log retention, cleanup, or archival policies
- Admin log viewing or filtering interface
- STORE_UPDATED logging (no update store action exists yet)
- Exporting or downloading log data
- Real-time log streaming or notifications
- Log entry editing or deletion functionality
- Branch, order, or any other entity type logging beyond USER and STORE
