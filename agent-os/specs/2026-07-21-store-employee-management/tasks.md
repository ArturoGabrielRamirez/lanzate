# Task Breakdown: Store Employee Management

## Overview
Total Task Groups: 10

---

## Task List

### Database Layer

#### Task Group 1: Prisma Schema, Migration & Account Limits
**Dependencies:** None

- [x] 1.0 Complete schema and account limits layer
  - [x] 1.1 Write 2–4 focused tests for account limit utilities
    - Test `hasReachedEmployeesPerStoreLimit` returns true when count equals FREE limit (1)
    - Test `hasReachedEmployeesPerStoreLimit` returns false for PRO plan regardless of count
    - Test `getEmployeesPerStoreLimit` returns 1 for FREE and Infinity for PRO/ENTERPRISE
    - Limit to these 3 tests only — skip edge cases
  - [x] 1.2 Add enums to `prisma/schema.prisma`
    - `StoreEmployeeRole`: `MANAGER`, `EMPLOYEE` (no OWNER — ownership is always `Store.ownerId`)
    - `StoreInvitationStatus`: `PENDING`, `ACCEPTED`, `CANCELLED`, `EXPIRED`
  - [x] 1.3 Add `StoreEmployee` model to `prisma/schema.prisma`
    - `id` String `@id @default(cuid())`
    - `storeId` String, `userId` String (foreign keys with relations to Store and User)
    - `role` StoreEmployeeRole
    - 10 Boolean permission fields: `can_create_orders`, `can_update_orders`, `can_create_products`, `can_update_products`, `can_manage_stock`, `can_process_refunds`, `can_view_reports`, `can_manage_employees`, `can_manage_branches`, `can_manage_store`
    - `is_active` Boolean `@default(true)`, `position` String?, `department` String?, `salary` Float?, `hired_at` DateTime `@default(now())`, `fired_at` DateTime?, `notes` String?
    - `createdAt` DateTime `@default(now())`, `updatedAt` DateTime `@updatedAt`
    - `@@unique([storeId, userId])`, `@@index([storeId])`, `@@index([userId])`, `@@map("store_employees")`
  - [x] 1.4 Add `StoreInvitation` model to `prisma/schema.prisma`
    - `id` String `@id @default(cuid())`
    - `storeId` String, `invitedByUserId` String (foreign keys to Store and User)
    - `email` String, `role` StoreEmployeeRole
    - `token` String `@unique @default(cuid())`
    - `status` StoreInvitationStatus `@default(PENDING)`
    - `expiresAt` DateTime, `acceptedAt` DateTime?
    - `createdAt` DateTime `@default(now())`, `updatedAt` DateTime `@updatedAt`
    - Follow the `EmailChangeRequest` model pattern for token field conventions
    - `@@index([token])`, `@@index([storeId])`, `@@index([email])`, `@@map("store_invitations")`
  - [x] 1.5 Extend `AccountLimits` type in `features/subscriptions/config/accountLimits.constants.ts`
    - Add `employeesPerStore: number` to the `AccountLimits` type
    - Add to `ACCOUNT_LIMITS`: `FREE: { employeesPerStore: 1 }`, `PRO: { employeesPerStore: Infinity }`, `ENTERPRISE: { employeesPerStore: Infinity }`
  - [x] 1.6 Add utilities to `features/subscriptions/config/accountLimits.utils.ts`
    - `getEmployeesPerStoreLimit(accountType)` — follow exact same pattern as `getBranchesPerStoreLimit`
    - `hasReachedEmployeesPerStoreLimit(accountType, currentCount)` — follow exact same pattern as `hasReachedBranchesPerStoreLimit`
  - [x] 1.7 Generate migration
    - Run `bunx prisma migrate dev --name add_store_employees`
    - Review generated SQL before confirming
    - Run `bunx prisma generate` to regenerate client types
  - [x] 1.8 Ensure schema layer tests pass
    - Run only the 2–4 tests written in 1.1
    - Verify migration runs successfully
    - Confirm Prisma client reflects new models and enums

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- Both new models exist in schema with correct fields, constraints, and indexes
- Enums `StoreEmployeeRole` and `StoreInvitationStatus` are available from `@prisma/client`
- `employeesPerStore` limit utilities work correctly for all plan tiers
- Migration runs without errors and `prisma generate` succeeds

---

### Feature Foundation

#### Task Group 2: Feature Directory, Types, Schemas & Constants
**Dependencies:** Task Group 1

- [x] 2.0 Complete feature foundation
  - [x] 2.1 Create `features/employees/` directory with all standard subdirectories
    - `actions/`, `services/`, `data/`, `components/`, `types/`, `schemas/`, `constants/`
    - Add `index.ts` barrel files as needed
  - [x] 2.2 Create `features/employees/types/employee.types.ts`
    - Re-export `StoreEmployee`, `StoreInvitation`, `StoreEmployeeRole`, `StoreInvitationStatus` from `@prisma/client`
    - `StoreEmployeeWithUser` — `Prisma.StoreEmployeeGetPayload<{ include: { user: true } }>`
    - `StoreInvitationWithInviter` — `Prisma.StoreInvitationGetPayload<{ include: { invitedBy: true } }>`
    - `StoreEmployeePermissions` — Pick of the 10 boolean permission fields from StoreEmployee
    - `StoreAccessContext` — `{ store: Store; isOwner: true; permissions: null } | { store: Store; isOwner: false; permissions: StoreEmployeePermissions }`
    - `InviteEmployeePayload` — typed payload for invite action (email, role, all 10 permission booleans)
    - `EditEmployeePayload` — typed payload for edit action (role, HR fields, all 10 permission booleans)
    - Component prop types: `EmployeesTableProps`, `InviteEmployeeDialogProps`, `EditEmployeeDialogProps`, `PendingInvitationsTableProps`, `InvitationAcceptFormProps`
    - `UserStoreItem` — store list item with `role: 'OWNER' | 'EMPLOYEE'` discriminant (used by stores list)
  - [x] 2.3 Create `features/employees/constants/employee-defaults.constants.ts`
    - `EMPLOYEE_PERMISSION_DEFAULTS` record keyed by `StoreEmployeeRole`
    - MANAGER entry: all 10 permissions set to `true`
    - EMPLOYEE entry: only `can_create_orders` and `can_update_orders` set to `true`, the other 8 set to `false`
    - Export as `const` (not a class)
  - [x] 2.4 Create `features/employees/schemas/employee.schema.ts`
    - `inviteEmployeeSchema` (Yup): `email` (string, email, required, lowercase, trim), `role` (one of StoreEmployeeRole values, required), all 10 permission booleans (boolean, required, default false)
    - `editEmployeeSchema` (Yup): `role` (required), all 10 permission booleans (required), `position` (string, optional), `department` (string, optional), `salary` (number, optional, min 0)
    - Export inferred types: `InviteEmployeeInput`, `EditEmployeeInput`
    - Follow the `employeeBaseSchema` composition pattern from `backup/features/employees/schemas/employee-schema.ts` (adapted to remove OWNER/SUPERVISOR/CASHIER/STOCKIST/SALES and add `can_manage_branches`)
  - [x] 2.5 Update `features/activity-log/constants/activity-log-ui.constants.ts`
    - Add to `ACTION_LABELS`: `EMPLOYEE_INVITED`, `EMPLOYEE_ACCEPTED`, `EMPLOYEE_CANCELLED`, `EMPLOYEE_UPDATED`, `EMPLOYEE_REMOVED` with human-readable Spanish labels
    - Add `EMPLOYEE` key to `ENTITY_BADGE_CLASS` with an appropriate color class (e.g. teal or violet variant)
    - Add `/stores/[subdomain]/operations/employees/[id]` pattern to `ENTITY_ROUTES`

**Acceptance Criteria:**
- `features/employees/` directory exists with all subdirectories
- All types are derived from Prisma types — no manually duplicated interfaces
- `EMPLOYEE_PERMISSION_DEFAULTS` correctly maps MANAGER to all-true and EMPLOYEE to orders-only
- Both Yup schemas validate correctly and export inferred TypeScript types
- Activity log constants compile without errors and include all 5 new action labels

---

### Data Layer

#### Task Group 3: Employee & Invitation Data Functions
**Dependencies:** Task Groups 1, 2

- [x] 3.0 Complete data layer
  - [x] 3.1 Write 2–5 focused tests for data functions
    - Test `getStoreAccessContextData` returns `isOwner: true` when user is the store owner
    - Test `getStoreAccessContextData` returns `isOwner: false` with permissions when user is an active employee
    - Test `getStoreAccessContextData` returns `null` when user has no relation to the store
    - Limit to these 3 tests only
  - [x] 3.2 Create `features/employees/data/get-store-employees.data.ts`
    - `getStoreEmployeesData(storeId)` — fetch all `StoreEmployee` records with `is_active = true`, include `user` relation (avatar, name, email)
    - Import prisma from `@/features/core`
  - [x] 3.3 Create `features/employees/data/get-store-invitations.data.ts`
    - `getStoreInvitationsData(storeId)` — fetch `StoreInvitation` records with `status = PENDING`, include `invitedBy` relation
  - [x] 3.4 Create `features/employees/data/count-store-employees.data.ts`
    - `countStoreEmployeesData(storeId)` — count active `StoreEmployee` records (`is_active = true`) plus PENDING `StoreInvitation` records for the store
    - Returns a single number (combined count for limit enforcement)
  - [x] 3.5 Create `features/employees/data/insert-store-employee.data.ts`
    - `insertStoreEmployeeData(payload)` — create `StoreEmployee` record
    - Accepts all 10 permissions, role, storeId, userId, and optional HR fields
  - [x] 3.6 Create `features/employees/data/update-store-employee.data.ts`
    - `updateStoreEmployeeData(id, payload)` — update role, permissions, and HR fields
    - `softDeleteStoreEmployeeData(id)` — sets `is_active = false` and `fired_at = new Date()`
  - [x] 3.7 Create `features/employees/data/insert-store-invitation.data.ts`
    - `insertStoreInvitationData(payload)` — create `StoreInvitation` with `token = cuid()` and `expiresAt = now + 7 days`
  - [x] 3.8 Create `features/employees/data/update-store-invitation.data.ts`
    - `cancelStoreInvitationData(id)` — set `status = CANCELLED`
    - `acceptStoreInvitationData(id)` — set `status = ACCEPTED` and `acceptedAt = new Date()`
    - `resendStoreInvitationData(id)` — reset `expiresAt = now + 7 days` (status stays PENDING)
  - [x] 3.9 Create `features/employees/data/get-store-invitation-by-token.data.ts`
    - `getStoreInvitationByTokenData(token)` — fetch invitation including `store` and `invitedBy` relations
    - Returns null if not found
  - [x] 3.10 Create `features/stores/data/get-store-access-context.data.ts`
    - `getStoreAccessContextData(subdomain, userId)` — single Prisma query joining Store and StoreEmployee
    - If user is `Store.ownerId` → return `{ store, isOwner: true, permissions: null }`
    - If user has active `StoreEmployee` record → return `{ store, isOwner: false, permissions: StoreEmployeePermissions }`
    - Otherwise → return `null`
    - Wrap with React `cache()` for layout-level deduplication
  - [x] 3.11 Update `features/stores/data/find-user-stores.data.ts`
    - Extend query to also fetch stores where user has an active `StoreEmployee` record
    - Return a unified list — each item carries `role: 'OWNER' | 'EMPLOYEE'` discriminant
    - Owned stores get `role: 'OWNER'`, employee stores get `role: 'EMPLOYEE'`
  - [x] 3.12 Ensure data layer tests pass
    - Run only the 2–5 tests written in 3.1
    - Confirm `getStoreAccessContextData` handles all three access scenarios

**Acceptance Criteria:**
- The 2–5 tests written in 3.1 pass
- All data functions are pure Prisma queries with no business logic
- `getStoreAccessContextData` uses a single efficient query (no N+1)
- `countStoreEmployeesData` counts both active employees AND pending invitations combined
- `find-user-stores.data.ts` returns stores the user owns alongside stores the user works at

---

### Email Template

#### Task Group 4: StoreInvitationEmail Template
**Dependencies:** Task Group 2

- [x] 4.0 Complete email template
  - [x] 4.1 Create `features/global/components/email-templates/StoreInvitationEmail.tsx`
    - Props: `storeName`, `inviterName`, `role` (MANAGER | EMPLOYEE), `inviteUrl` (`${LANZATE_URL}/invite/${token}`)
    - Follow the dark-themed layout and component structure of `WelcomeEmail.tsx` exactly
    - Include: store name header, inviter attribution ("te ha invitado"), role display, prominent CTA button to `inviteUrl`
    - Include expiry notice ("Este enlace expira en 7 días")
    - Export component from `features/global/components/email-templates/index.ts`
  - [x] 4.2 Verify template renders without errors
    - Confirm all props are typed (no `any`)
    - Confirm the invite URL is rendered as a clickable button/link

**Acceptance Criteria:**
- `StoreInvitationEmail` component renders without TypeScript errors
- Invitation URL is prominently displayed as a CTA button
- Template style matches the existing dark-themed email templates
- Exported from the email-templates index barrel

---

### Services & Actions Layer

#### Task Group 5: Employee Services & Server Actions
**Dependencies:** Task Groups 2, 3, 4

- [x] 5.0 Complete services and actions layer
  - [x] 5.1 Write 2–6 focused tests for critical action behaviors
    - Test `inviteEmployeeAction` rejects when store is at FREE plan employee limit
    - Test `inviteEmployeeAction` succeeds and returns the new invitation on valid input
    - Test `acceptInvitationAction` rejects if invitation token is expired
    - Test `removeEmployeeAction` soft-deletes (is_active = false) instead of hard-deleting
    - Limit to these 4 tests only
  - [x] 5.2 Create `features/employees/services/invitation.service.ts`
    - `sendInvitationService(storeId, ownerId, payload)`:
      1. Count current employees + pending invitations via `countStoreEmployeesData`
      2. Get owner's account type and call `hasReachedEmployeesPerStoreLimit` — throw error with clear message if at limit
      3. Call `insertStoreInvitationData` to create invitation record
      4. Send `StoreInvitationEmail` via `sendEmail` (fire-and-forget `.catch(console.error)`)
      5. Log `EMPLOYEE_INVITED` via `insertLogEntry`
    - `cancelInvitationService(invitationId)`: call `cancelStoreInvitationData`, log `EMPLOYEE_CANCELLED`
    - `resendInvitationService(invitationId)`: call `resendStoreInvitationData`, re-send email (fire-and-forget)
  - [x] 5.3 Create `features/employees/services/employee-management.service.ts`
    - `editEmployeeService(employeeId, payload)`: call `updateStoreEmployeeData`, log `EMPLOYEE_UPDATED`
    - `removeEmployeeService(employeeId)`: call `softDeleteStoreEmployeeData`, log `EMPLOYEE_REMOVED`
  - [x] 5.4 Create `features/employees/services/invitation-acceptance.service.ts`
    - `acceptInvitationService(token, userId)`:
      1. Fetch invitation by token via `getStoreInvitationByTokenData`
      2. Validate: throw if not found, if status !== PENDING, or if `expiresAt < new Date()`
      3. Call `insertStoreEmployeeData` with permissions from the invitation record
      4. Call `acceptStoreInvitationData`
      5. Log `EMPLOYEE_ACCEPTED` activity entry
      6. Fire-and-forget notification email to store owner via `sendEmail`
    - `declineInvitationService(token)`: call `cancelStoreInvitationData` on the invitation
  - [x] 5.5 Create action files in `features/employees/actions/`
    - `invite-employee.action.ts` — `inviteEmployeeAction(storeId, formData)`: validate with `inviteEmployeeSchema`, call `sendInvitationService`, `revalidatePath`
    - `cancel-invitation.action.ts` — `cancelInvitationAction(invitationId)`: call `cancelInvitationService`, `revalidatePath`
    - `resend-invitation.action.ts` — `resendInvitationAction(invitationId)`: call `resendInvitationService`, `revalidatePath`
    - `edit-employee.action.ts` — `editEmployeeAction(employeeId, formData)`: validate with `editEmployeeSchema`, call `editEmployeeService`, `revalidatePath`
    - `remove-employee.action.ts` — `removeEmployeeAction(employeeId)`: call `removeEmployeeService`, `revalidatePath`
    - `accept-invitation.action.ts` — `acceptInvitationAction(token)`: get current user, call `acceptInvitationService`
    - `decline-invitation.action.ts` — `declineInvitationAction(token)`: call `declineInvitationService`
    - All actions must wrap logic in `actionWrapper` and return `formatSuccessResponse` — mirror the pattern from `features/stores/actions/`
  - [x] 5.6 Update `features/stores/actions/get-user-stores.action.ts`
    - Ensure the underlying data call returns the updated `UserStoreItem` list (with `role` discriminant from Task Group 3.11)
    - Action return type must reflect `UserStoreItem[]`
  - [x] 5.7 Ensure action layer tests pass
    - Run only the 2–6 tests written in 5.1
    - Verify limit enforcement, expiry check, and soft-delete behavior

**Acceptance Criteria:**
- The 2–6 tests written in 5.1 pass
- All actions use `actionWrapper` and `formatSuccessResponse` — no manual try/catch in actions
- Limit check in `sendInvitationService` counts both active employees AND pending invitations
- Invitation acceptance validates token, status, and expiry server-side on every call
- All 5 activity log entries (`EMPLOYEE_INVITED`, `EMPLOYEE_ACCEPTED`, `EMPLOYEE_CANCELLED`, `EMPLOYEE_UPDATED`, `EMPLOYEE_REMOVED`) are logged correctly
- Email sends are fire-and-forget (`.catch(console.error)`) and never block the action response

---

### Public Route

#### Task Group 6: Invite Acceptance Page (`/invite/[token]`)
**Dependencies:** Task Group 5

- [x] 6.0 Complete the public invite acceptance route
  - [x] 6.1 Create `app/[locale]/(public)/invite/[token]/page.tsx` (Server Component)
    - Accept `params: { token: string }` from the route
    - Fetch invitation via `getStoreInvitationByTokenData(token)`
    - Server-side validation on every page load:
      - If not found → render `<InvitationErrorPage message="Invitación no encontrada" />`
      - If `status === ACCEPTED` → render `<InvitationErrorPage message="Esta invitación ya fue aceptada" />`
      - If `status === CANCELLED` → render `<InvitationErrorPage message="Esta invitación fue cancelada" />`
      - If `expiresAt < new Date()` → render `<InvitationErrorPage message="Esta invitación ha expirado" />`
    - If not authenticated → `redirect('/login?returnUrl=/invite/[token]')` so token survives auth
    - If authenticated and invitation is valid → render `<InvitationAcceptForm>` with invitation data
    - Do not use `notFound()` — always render a user-friendly error message page for invalid tokens
  - [x] 6.2 Create `features/employees/components/invitation-accept-form.tsx` (Client Component, `"use client"`)
    - Props: `invitation` (StoreInvitationWithInviter including store and invitedBy), `token`
    - Displays: store name, inviting user's name, offered role badge
    - Accept button → calls `acceptInvitationAction(token)` via `useTransition`, shows toast, redirects to `/stores/[subdomain]` on success
    - Decline button → calls `declineInvitationAction(token)` via `useTransition`, shows toast, redirects to `/stores`
    - Prop types defined in `features/employees/types/employee.types.ts`
  - [x] 6.3 Create `features/employees/components/invitation-error-page.tsx`
    - Simple centered layout with icon, message, and a link to `/stores`
    - Accepts `message: string` prop

**Acceptance Criteria:**
- `/invite/[token]` is accessible without authentication
- Expired, accepted, and cancelled invitations render descriptive error pages (no redirect, no `notFound()`)
- Unauthenticated users are redirected to `/login` with the token preserved in the return URL
- After accepting, the user is redirected to the store admin panel
- After declining, the user is redirected to `/stores`

---

### Employees Admin UI

#### Task Group 7: Employees Admin Page & Components
**Dependencies:** Task Group 5

- [x] 7.0 Complete the employees admin UI
  - [x] 7.1 Write 2–5 focused tests for UI component behavior
    - Test `InviteEmployeeDialog` pre-populates MANAGER permission defaults when MANAGER role is selected
    - Test `InviteEmployeeDialog` pre-populates EMPLOYEE permission defaults when EMPLOYEE role is selected
    - Test `EmployeesTable` renders an "Empleado" row for each active employee
    - Limit to these 3 tests only
  - [x] 7.2 Create `features/employees/components/employees-table.tsx`
    - Adapt `backup/features/employees/components/employees-table.tsx` to V4 patterns:
      - Use `DataTable` from `@/features/global/components/table`
      - String cuid IDs (not integers)
      - 10 permissions (add `can_manage_branches`)
      - No class usage — functions only
      - Prop types from `features/employees/types/employee.types.ts`
    - Columns: avatar (`Avatar` component), name, email, role badge, `is_active` status pill, `hired_at` formatted date, position, department
    - Row actions: Edit (opens `EditEmployeeDialog`), Remove (confirm then call `removeEmployeeAction`)
  - [x] 7.3 Create `features/employees/components/pending-invitations-table.tsx`
    - Use `DataTable` from `@/features/global/components/table`
    - Columns: email, role badge, sent date (`createdAt`), expiry date (`expiresAt`)
    - Row actions: Cancel (calls `cancelInvitationAction`), Resend (calls `resendInvitationAction`)
    - Prop types from `features/employees/types/employee.types.ts`
  - [x] 7.4 Create `features/employees/components/invite-employee-dialog.tsx`
    - Use `Dialog` from `@/features/global/components/dialog/dialog.tsx` with `responsive="drawer-mobile"` (Dialog on desktop, bottom Drawer on mobile) — follow pattern of other store feature dialogs
    - Form fields: email input, role selector (MANAGER | EMPLOYEE), 10 permission checkboxes
    - On role change → auto-populate permission checkboxes from `EMPLOYEE_PERMISSION_DEFAULTS[role]` (defaults remain editable)
    - On submit → call `inviteEmployeeAction(storeId, formData)` via `useTransition`
    - Use `yupResolver(inviteEmployeeSchema)` with `react-hook-form`
    - Show success toast and close dialog on success; show error toast on failure
    - Prop types in `features/employees/types/employee.types.ts`
  - [x] 7.5 Create `features/employees/components/edit-employee-dialog.tsx`
    - Use `Dialog` with `responsive="drawer-mobile"`
    - Form fields: role selector, 10 permission toggles, HR fields (position, department, salary)
    - Pre-populate with current employee values on open
    - On submit → call `editEmployeeAction(employeeId, formData)` via `useTransition`
    - Use `yupResolver(editEmployeeSchema)` with `react-hook-form`
    - Prop types in `features/employees/types/employee.types.ts`
  - [x] 7.6 Replace `app/[locale]/(private)/stores/[subdomain]/operations/employees/page.tsx`
    - Remove the existing `StoreComingSoon` placeholder entirely
    - Server Component: fetch employees via `getStoreEmployeesData(storeId)` and invitations via `getStoreInvitationsData(storeId)`
    - Render `<EmployeesTable>` and `<PendingInvitationsTable>` in separate sections (or tabs)
    - Include an "Invitar empleado" button at the top that opens `<InviteEmployeeDialog>`
    - Gate the page: if employee lacks `can_manage_employees` permission → call `notFound()`
  - [x] 7.7 Update the sidebar quick action "Add Employee"
    - In the function that produces quick action buttons (following `getQuickActionButtons`/`onCreateBranch` pattern), change the "Add Employee" entry from `disabled: true` to a callback that triggers `InviteEmployeeDialog`
    - This must mirror how `onCreateBranch` surfaces the branch creation dialog from the sidebar

  - [x] 7.8 Ensure UI tests pass
    - Run only the 2–5 tests written in 7.1
    - Verify permission defaults populate correctly on role change

**Acceptance Criteria:**
- The 2–5 tests written in 7.1 pass
- Employees page fully replaces the StoreComingSoon placeholder
- `InviteEmployeeDialog` pre-fills permission checkboxes based on role selection using `EMPLOYEE_PERMISSION_DEFAULTS`
- Role change updates checkboxes without resetting user-modified permissions until the role selector itself changes
- Remove action uses soft delete only — no hard deletes
- Dialogs use `responsive="drawer-mobile"` (Dialog on desktop, bottom Drawer on mobile)
- Sidebar "Add Employee" quick action opens the invite dialog

---

### Access Context Integration

#### Task Group 8: Store Admin Layout & Permission Gating
**Dependencies:** Task Groups 2, 3

- [x] 8.0 Complete access context integration
  - [x] 8.1 Write 2–4 focused tests for access gating behavior
    - Test that layout calls `notFound()` when `getStoreAccessContextData` returns `null`
    - Test that an employee without `can_view_reports` cannot access the reports admin page
    - Limit to these 2 tests only
  - [x] 8.2 Update `app/[locale]/(private)/stores/[subdomain]/layout.tsx`
    - Replace `getOwnedStoreBySubdomainData` call with `getStoreAccessContextData(subdomain, userId)`
    - If the result is `null` → call `notFound()`
    - Pass `isOwner` and `permissions` (or the full `StoreAccessContext`) down to `StoreAdminSidebar`
    - Ensure the existing owner experience is fully preserved (isOwner: true path must behave identically to before)
  - [x] 8.3 Update `features/stores/components/store-admin-sidebar.tsx`
    - Add optional `accessContext` prop (typed as `SidebarAccessContext` from `features/employees/types/`)
    - Conditionally hide sidebar nav sections based on permissions:
      - Orders section: hide if `!isOwner && !permissions.can_create_orders && !permissions.can_update_orders`
      - Products/Inventory: hide if `!isOwner && !permissions.can_create_products && !permissions.can_update_products && !permissions.can_manage_stock`
      - Branches: hide if `!isOwner && !permissions.can_manage_branches`
      - Employees: hide if `!isOwner && !permissions.can_manage_employees`
      - Settings/Store: hide if `!isOwner && !permissions.can_manage_store`
      - Reports: hide if `!isOwner && !permissions.can_view_reports`
      - Dashboard and History items remain always visible to all employees
    - When `accessContext` is not provided (or `isOwner: true`) → show all sections (preserves owner experience)
  - [x] 8.4 Create `features/stores/services/require-store-access.service.ts`
    - `requireStoreAccess(subdomain, userId, requiredPermission?)` — calls `getStoreAccessContextData`, throws `notFound()` if null, optionally checks `permissions[requiredPermission]` and throws `notFound()` if permission is absent
    - Used by individual admin pages to enforce per-page permission checks cleanly
  - [x] 8.5 Update individual admin pages that call `getOwnedStoreBySubdomainData` directly
    - Identify affected pages (e.g., `app/[locale]/(private)/stores/[subdomain]/orders/page.tsx` and any others)
    - Replace `getOwnedStoreBySubdomainData` calls with `requireStoreAccess(subdomain, userId, 'can_create_orders')` (or the appropriate permission per page)
    - Ensure each page fails gracefully (notFound) for employees who lack the required permission
  - [x] 8.6 Ensure access gating tests pass
    - Run only the 2–4 tests written in 8.1

**Acceptance Criteria:**
- The 2–4 tests written in 8.1 pass
- Existing store owner experience is fully unaffected — owner sees all sections as before
- Active employees with correct permissions can access corresponding admin pages
- Active employees lacking a permission see those sidebar sections hidden and are blocked at the page level
- No page still calls `getOwnedStoreBySubdomainData` (confirm zero remaining usages in store admin pages)

---

### Stores List

#### Task Group 9: Employee Stores in `/stores` List
**Dependencies:** Task Groups 3, 5

- [x] 9.0 Complete the stores list employee badge
  - [x] 9.1 Write 2–3 focused tests
    - Test that `getUserStoresAction` returns employer stores alongside owned stores
    - Test that employer stores have `role: 'EMPLOYEE'` in the returned list
    - Limit to these 2 tests only
  - [x] 9.2 Update `features/stores/components/store-card.tsx`
    - Accept optional `role: 'OWNER' | 'EMPLOYEE'` prop (add to the component's prop type in `features/stores/types/`)
    - When `role === 'EMPLOYEE'`, render a small "Empleado" badge using the existing `Badge` component from `@/features/global/components/badge`
    - Badge should be visually distinct but not intrusive — position consistently with other badges already on the card
    - When `role` is undefined or `'OWNER'`, render nothing extra (preserves current behavior)
  - [x] 9.3 Update `features/stores/components/stores-list-container.tsx` (or equivalent)
    - Pass the `role` discriminant from each `UserStoreItem` down to `<StoreCard role={item.role} />`
  - [x] 9.4 Ensure stores list tests pass
    - Run only the 2–3 tests written in 9.1
    - Visually verify that employer stores appear in the list with the "Empleado" badge

**Acceptance Criteria:**
- The 2–3 tests written in 9.1 pass
- Stores the user works at appear in `/stores` alongside owned stores
- Each employer store shows a clear "Empleado" badge using the existing `Badge` component
- Owned stores show no badge change (backward-compatible)

---

### Testing

#### Task Group 10: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–9

- [x] 10.0 Review existing tests and fill critical gaps only
  - [x] 10.1 Review all tests from Task Groups 1–9
    - Review 2–4 tests from Task Group 1 (schema/limits)
    - Review 2–5 tests from Task Group 3 (data layer)
    - Review 2–6 tests from Task Group 5 (actions)
    - Review 2–5 tests from Task Group 7 (UI components)
    - Review 2–4 tests from Task Group 8 (access gating)
    - Review 2–3 tests from Task Group 9 (stores list)
    - Total existing coverage: approximately 12–27 tests
  - [x] 10.2 Analyze critical coverage gaps for this feature only
    - Identify critical user workflows that lack test coverage
    - Focus only on gaps in: invite flow end-to-end, acceptance flow end-to-end, permission gating
    - Do NOT assess general application test coverage
    - Prioritize integration-level gaps over unit gaps
  - [x] 10.3 Write up to 10 additional strategic tests maximum
    - End-to-end: invite → accept → employee appears in `/stores` list
    - End-to-end: invite at FREE plan limit → second invite correctly rejected
    - Resend invitation resets expiry and re-sends email
    - Expired token on `/invite/[token]` renders error page (not redirect)
    - Sidebar hides sections correctly for employee with partial permissions
    - Add only tests that fill identified critical gaps — skip edge cases and validation-only tests
  - [x] 10.4 Run feature-specific tests only
    - Run only tests related to this feature (all tests from groups 1, 3, 5, 7, 8, 9, plus 10.3)
    - Expected total: approximately 22–37 tests
    - Do NOT run the entire application test suite
    - Confirm all feature-specific tests pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 22–37 tests total)
- Critical invite flow, acceptance flow, and permission gating workflows are covered
- No more than 10 additional tests added in this group
- No test in this group duplicates coverage already provided by groups 1–9

---

## Execution Order

Recommended implementation sequence:

1. **Schema & Account Limits** (Task Group 1) — foundational, everything depends on Prisma types
2. **Feature Foundation** (Task Group 2) — types, schemas, constants needed by all other layers
3. **Data Layer** (Task Group 3) — pure data functions, no business logic; enables services
4. **Email Template** (Task Group 4) — needed by invitation service before actions are wired
5. **Services & Actions** (Task Group 5) — business logic and server actions; consumed by UI and routes
6. **Invite Acceptance Route** (Task Group 6) — public `/invite/[token]` page using actions from Group 5
7. **Employees Admin UI** (Task Group 7) — admin page, table, and dialogs using actions from Group 5
8. **Access Context Integration** (Task Group 8) — layout and sidebar updates using data from Group 3
9. **Stores List Badge** (Task Group 9) — StoreCard badge update using updated action from Group 5
10. **Test Review & Gap Analysis** (Task Group 10) — after all feature layers are complete
