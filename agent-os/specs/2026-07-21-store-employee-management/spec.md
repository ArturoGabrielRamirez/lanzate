# Specification: Store Employee Management

## Goal

Allow store owners to invite users as employees (MANAGER or EMPLOYEE role) via email token, grant them granular access to the store admin panel, and surface employee-linked stores in the user's store list.

## User Stories

- As a store owner, I want to invite someone by email to be an employee of my store so that they can access the admin panel with controlled permissions.
- As an invited user, I want to open a link from an invitation email, authenticate (signing up with T&C if needed), and accept or decline the invitation so that I can start working in the store's admin panel.
- As an employee, I want my employer's store to appear in my `/stores` list (with an "Empleado" badge) so that I can navigate to the store admin panel I have access to.

## Specific Requirements

**Prisma schema — new models and enums**
- Add enums `StoreEmployeeRole` (MANAGER, EMPLOYEE) and `StoreInvitationStatus` (PENDING, ACCEPTED, CANCELLED, EXPIRED). OWNER is not an assignable role; ownership is always derived from `Store.ownerId`.
- `StoreEmployee` model: `id` (cuid), `storeId`, `userId`, `role` (StoreEmployeeRole), ten boolean permissions (`can_create_orders`, `can_update_orders`, `can_create_products`, `can_update_products`, `can_manage_stock`, `can_process_refunds`, `can_view_reports`, `can_manage_employees`, `can_manage_branches`, `can_manage_store`), `is_active`, `position`, `department`, `salary` (Float?), `hired_at`, `fired_at?`, `notes?`, `created_at`, `updated_at`. Unique constraint on `(storeId, userId)`.
- `StoreInvitation` model: `id` (cuid), `storeId`, `invitedByUserId`, `email`, `role` (StoreEmployeeRole), `token` (cuid, unique), `status` (StoreInvitationStatus, default PENDING), `expiresAt` (+7 days), `acceptedAt?`, `created_at`, `updated_at`. Follow the `EmailChangeRequest` model pattern for token fields.
- Add `employeesPerStore` to `AccountLimits` type and to `ACCOUNT_LIMITS` config: FREE = 1, PRO = Infinity, ENTERPRISE = Infinity. Add corresponding `getEmployeesPerStoreLimit` and `hasReachedEmployeesPerStoreLimit` utilities following the `branchesPerStore` pattern exactly.

**Invitation flow (owner side)**
- Invite dialog on the employees page: email input, role selector (MANAGER | EMPLOYEE), 10 permission checkboxes pre-filled by role defaults. MANAGER defaults: all 10 ON. EMPLOYEE defaults: only `can_create_orders` and `can_update_orders` ON. Defaults are editable before sending.
- Before creating the invitation, the service must count active `StoreEmployee` records + PENDING `StoreInvitation` records for the store and check against `employeesPerStore` limit for the owner's account type. Reject with a clear error if at limit.
- Create `StoreInvitation` record with a generated cuid token and `expiresAt = now + 7 days`. Send a `StoreInvitationEmail` React email template via `sendEmail`. Invitation link format: `[LANZATE_URL]/invite/[token]`.
- Pending invitations listed in a separate section of the employees page: email, role badge, sent date, expiry date, Cancel and Resend action buttons. Cancel sets status to CANCELLED. Resend resets `expiresAt` to now + 7 days and re-sends the email.
- Log `EMPLOYEE_INVITED` activity entry on successful invite.

**Invitation acceptance flow (`/invite/[token]`)**
- Public route at `app/[locale]/(public)/invite/[token]/page.tsx`. No auth required to land on the page.
- Server-side: fetch invitation by token, validate on every page load: if EXPIRED (check `expiresAt < now`), ACCEPTED, or CANCELLED → render an error page with an appropriate message. Do not redirect.
- If not authenticated → redirect to `/login` (or `/signup`) with the token preserved in a return URL query param so it survives authentication.
- If the user signs up via the invitation link, the full regular signup flow applies including the Terms & Conditions acceptance step — no steps are skipped.
- After authentication, the page shows: store name, inviting user's name, offered role. Accept and Decline buttons are rendered as a client form.
- On Accept: create `StoreEmployee` record with the permissions stored in the invitation, mark invitation as ACCEPTED (`acceptedAt = now`), log `EMPLOYEE_ACCEPTED` activity entry, send a fire-and-forget notification email to the store owner.
- On Decline: mark invitation as CANCELLED. No employee record is created.

**Employees admin page (`/stores/[subdomain]/operations/employees`)**
- Replace the current `StoreComingSoon` placeholder page entirely.
- Active employees section: `DataTable` with columns — avatar, name, email, role badge, is_active status, hired_at date, position, department. Row actions: Edit (opens edit dialog), Remove (soft delete — sets `is_active = false`, `fired_at = now()`).
- Pending invitations section below (or in a tab): email, role badge, sent date, expiry date. Row actions: Cancel, Resend.
- Invite button at the top triggers the invite dialog. The quick-action "Add Employee" button in the sidebar must be updated from `disabled: true` to trigger this same dialog (follow the pattern of `onCreateBranch` callback in `getQuickActionButtons`).
- Edit employee dialog: role selector + 10 permission toggles + HR fields (position, department, salary). Saving updates `StoreEmployee`. Log `EMPLOYEE_UPDATED` activity entry.
- Remove employee: soft delete only. Log `EMPLOYEE_REMOVED` activity entry. Do not hard-delete the record.

**Access context — store admin layout and gating**
- Add `getStoreAccessContextData` to `features/stores/data/`. It runs a single Prisma query joining Store and StoreEmployee: returns `{ store, isOwner: true, permissions: null }` if the user is the store owner, `{ store, isOwner: false, permissions: StoreEmployeePermissions }` if the user is an active employee, or `null` if neither. Cache with React `cache()` at the layout level.
- Update `app/[locale]/(private)/stores/[subdomain]/layout.tsx` to call `getStoreAccessContextData` instead of `getOwnedStoreBySubdomainData`. If the result is null, call `notFound()`. Pass `isOwner` and `permissions` down to `StoreAdminSidebar`.
- `StoreAdminSidebar` receives an optional `accessContext` prop (types in `features/stores/types/`). Sidebar sections that require a permission (orders, products/inventory, branches, employees, settings/store) are conditionally hidden when `!isOwner && !permissions[correspondingPermission]`. The Dashboard and History items remain always visible to all employees.
- Individual admin pages that previously called `getOwnedStoreBySubdomainData` directly (e.g. orders page) must be updated to either use the access context from layout or call a new `requireStoreAccessData` helper that encapsulates the permission check and returns 403/notFound for unauthorized employees.

**Employee stores in the `/stores` list**
- Update `getUserStoresAction` and its underlying data function to also fetch stores where the current user has an active `StoreEmployee` record. Return them in a unified list with a `role: 'OWNER' | 'EMPLOYEE'` discriminant on each store item.
- `StoreCard` renders a small "Empleado" badge (using the existing `Badge` component from `@/features/global/components/badge`) for stores where `role === 'EMPLOYEE'`.

**Feature directory structure**
- Create `features/employees/` with standard subdirectories: `actions/`, `services/`, `data/`, `components/`, `types/`, `schemas/`, `constants/`.
- `constants/employee-defaults.constants.ts`: export `EMPLOYEE_PERMISSION_DEFAULTS` for MANAGER (all true) and EMPLOYEE (orders only). Used to pre-populate form checkboxes when a role is selected.
- `schemas/employee.schema.ts`: compose two Yup schemas — `inviteEmployeeSchema` (email required, role required, 10 permission booleans) and `editEmployeeSchema` (role, HR fields, 10 permission booleans). Export inferred types. Follow the `employeeBaseSchema` composition pattern from the backup.
- All types (component props, payload types, access context types) in `features/employees/types/`.

**Activity log**
- Add to `ACTION_LABELS` in `activity-log-ui.constants.ts`: `EMPLOYEE_INVITED`, `EMPLOYEE_ACCEPTED`, `EMPLOYEE_CANCELLED`, `EMPLOYEE_UPDATED`, `EMPLOYEE_REMOVED`.
- Add `EMPLOYEE` key to `ENTITY_BADGE_CLASS` with an appropriate color class.
- Add `/stores/[subdomain]/operations/employees/[id]` route pattern to `ENTITY_ROUTES` for deep-link support.

## Existing Code to Leverage

**`features/global/services/email.service.ts` — `sendEmail`**
- Use as-is (fire-and-forget `.catch(console.error)` pattern) for both the invitation email and the owner notification email.
- Create a new `StoreInvitationEmail` React email component in `features/global/components/email-templates/` following the structure and dark-themed styling of `WelcomeEmail.tsx`.

**`features/global/utils/action-wrapper.ts` — `actionWrapper` + `formatSuccessResponse`**
- All new server actions in `features/employees/actions/` must wrap logic in `actionWrapper` and return `formatSuccessResponse`. Mirror the pattern used in `features/stores/actions/`.

**`backup/features/employees/` — employees table, edit button, data functions**
- `EmployeesTable` → adapt to V4 patterns: string cuid IDs (not integer), 10 permissions (add `can_manage_branches`), no class usage, prop types in `types/`, use `DataTable` from `@/features/global/components/table` (same component the backup uses).
- `editEmployeeSchema` from backup → adapt field list (add `can_manage_branches`, remove OWNER/SUPERVISOR/CASHIER/STOCKIST/SALES from role enum).
- `select-employee-from-store.data.ts` and `update-employee.data.ts` from backup → adapt field names and ID types for V4 Prisma schema.

**`features/global/components/dialog/dialog.tsx` — Dialog with `responsive="drawer-mobile"`**
- Use for both the Invite Employee dialog and the Edit Employee dialog (Dialog on desktop, bottom Drawer on mobile). Follow the pattern used in other store feature dialogs.

**`features/subscriptions/config/accountLimits.constants.ts` and `accountLimits.utils.ts`**
- Extend `AccountLimits` type with `employeesPerStore: number`. Add the key to `ACCOUNT_LIMITS` (FREE: 1, PRO: Infinity, ENTERPRISE: Infinity). Add `getEmployeesPerStoreLimit` and `hasReachedEmployeesPerStoreLimit` functions following the exact same pattern as the `branchesPerStore` helpers.

**`features/global/data/insert-activity-log.data.ts` — `insertLogEntry`**
- Use directly in employee actions for all five activity log entries (INVITED, ACCEPTED, CANCELLED, UPDATED, REMOVED), following the pattern in `backup/features/employees/actions/create-employee.action.ts`.

## Out of Scope

- Contracts system (upload, assign, sign, reject, approve, expire).
- Employee self-removal ("leave store" action from the employee's side).
- Ownership transfer (changing `Store.ownerId`).
- OWNER as an assignable `StoreEmployeeRole` — ownership is always `Store.ownerId`.
- Salary payment tracking, payroll, or financial reporting.
- Supplier management and purchase orders (separate upcoming feature).
- Bulk invite (multiple emails in one form submission).
- Per-branch employee assignment (employees are store-level only in this sprint).
- Employee shift scheduling.
- Real-time (Supabase Realtime) notifications for invitation acceptance.
- CSV export of the employee list.
- A dedicated "my workplaces" section for employees — covered by the `/stores` badge approach.
- Transferring an active employee record to a different user.
