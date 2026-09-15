# Spec Requirements: Store Employee Management

## Initial Description

Gestión de empleados por tienda (BLOQUE 4.1) — sistema de roles y permisos para que los dueños de tiendas puedan agregar empleados (encargados, cajeros, etc.) con acceso controlado al panel de administración. Incluye: invitación por email, roles predefinidos (OWNER, MANAGER, EMPLOYEE), permisos granulares por feature (órdenes, productos, branches, analytics, empleados), aceptación de invitación, remoción de empleados. El schema V4 puede o no tener tablas para esto — verificar. Referencia: backup/features/employees/ (no analizado en detalle aún).

---

## Requirements Discussion

### First Round Questions

**Q1:** Does the invitation flow require the recipient to already have a Lanzate account, or can we invite anyone by email (they create an account later)? I assumed: owner enters email → system sends invitation email with unique token link → recipient opens link, creates account (or logs in) → clicks Accept → becomes employee.
**Answer:** Yes, use the email invitation flow with token link. Improvements to the backup's flow are welcome.

**Q2:** Currently the entire store admin panel (`/stores/[subdomain]/...`) is owner-only. Should employees access the same admin panel URLs (with sections filtered by permissions), or have a separate simplified view at a different URL?
**Answer:** User deferred to spec researcher recommendation.

**Q3:** Should selecting a role (MANAGER / EMPLOYEE) auto-populate permission defaults that the owner can then adjust, or should the owner always configure every permission manually?
**Answer:** User deferred to spec researcher recommendation.

**Q4:** The backup had 9 boolean permissions. The raw idea mentions orders, products, branches, analytics, employees as permission domains. Should we adopt the backup's 9 + add `can_manage_branches` = 10 total?
**Answer:** User deferred to spec researcher recommendation.

**Q5:** When a user accepts an employee invitation to a store they don't own, should that store appear in their `/stores` dashboard list alongside their own stores?
**Answer:** Yes — with a visual differentiation on the store card (e.g., a badge or label like "Empleado" vs. owner).

**Q6:** Are HR fields (position, department, salary) in scope?
**Answer:** Yes, include position, department, and salary.

**Q7:** What is explicitly out of scope for this sprint?
**Answer:** Contracts system is out. User wants all other out-of-scope items listed explicitly so nothing gets lost.

### Researcher Recommendations (Q2, Q3, Q4)

**Recommended answer to Q2 — Same URLs, permission-filtered:**
The store admin layout currently rejects non-owners via `getOwnedStoreBySubdomainData`. The correct fix is one surgical replacement: a new `getStoreAccessContextData` function that returns the store if the user is either the owner or an active employee, and alongside it returns an "access context" (owner flag + granular permissions). That context is passed to the layout, sidebar, and individual pages to conditionally hide or block sections the user lacks permission for. A separate `/employee/[subdomain]/...` URL tree would duplicate every route and component and create two diverging admin experiences to maintain forever — wrong tradeoff.

**Recommended answer to Q3 — Roles auto-populate defaults:**
Forcing manual configuration of every checkbox every time is error-prone and tedious. Roles auto-populate sensible defaults that the owner can override per-permission:
- MANAGER: all 10 permissions ON
- EMPLOYEE: only `can_create_orders` and `can_update_orders` ON, everything else OFF

The role field acts as a semantic label and a shortcut for defaults — it does not lock the permissions.

**Recommended answer to Q4 — 10 permissions (backup 9 + can_manage_branches):**
The backup's 9 permissions map cleanly to the current admin sidebar sections. Adding `can_manage_branches` covers the existing Branches feature in V4. No further additions recommended for this sprint.

### Follow-up Questions

**Follow-up 1:** When the invited email does not belong to an existing Lanzate account, the proposed flow is: recipient clicks link → redirected to signup/login with token preserved in URL → after authentication, auto-redirect to an "Accept your invitation" confirmation page. Correct? Or should creating an account with the invited email automatically accept without a confirmation step?
**Answer:** Confirmation page is correct. Important: if the invited user doesn't have a Lanzate account yet, the signup flow must include the Terms & Conditions acceptance step — the same as the regular signup flow. Do not skip it because they came from an invitation link.

**Follow-up 2:** Is there a maximum number of employees per store based on subscription tier?
**Answer:** FREE plan = max 1 employee per store. PRO plan = unlimited. Reasoning: a small local business won't need more than 1 employee with panel access; if they need 2 or more, they upgrade to PRO.

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Backup employee system — Path: `backup/features/employees/`
  - `backup/features/employees/actions/` — create, edit, delete, get permissions, get by filter actions
  - `backup/features/employees/data/` — insert, update, delete, select, permissions data functions
  - `backup/features/employees/components/` — EmployeesTable, CreateEmployeeButton, EditEmployeeButton, DeleteEmployeeButton
  - `backup/features/employees/schemas/employee-schema.ts` — Yup schemas for employee update
  - `backup/features/employees/access/` — `can-edit-employee.access.ts`, `can-delete-employee.access.ts`
  - `backup/features/employees/types/types.ts` — Employee, EmployeePermissions, EditEmployeePayload, and related types
  - Note: The backup's creation flow searched existing platform users directly (no email invitation). The V4 flow replaces this with email invitations.

- Feature: EmailChangeRequest token pattern — Path: `prisma/schema.prisma` (model `EmailChangeRequest`, lines 328–349)
  - Reference for: token-based flow with `expiresAt`, `status` flags, and cuid-based IDs

- Feature: Email service — Path: `features/global/services/email.service.ts`
  - Resend-backed `sendEmail` function used for all transactional emails

- Feature: Email templates — Path: `features/global/components/email-templates/`
  - Existing templates (WelcomeEmail, StoreCreatedEmail, etc.) as style reference for the new invitation email template

- Feature: Store admin layout (owner-only gating) — Path: `app/[locale]/(private)/stores/[subdomain]/layout.tsx`
  - Currently calls `getOwnedStoreBySubdomainData` — must be replaced/extended to allow employee access

- Feature: Store owner data function — Path: `features/stores/data/get-owned-store-by-subdomain.data.ts`
  - Reference for what the new `getStoreAccessContextData` function replaces

- Feature: Stores list — Path: `app/[locale]/(private)/stores/page.tsx` and `features/stores/components/stores-list-container.tsx`
  - Must be updated to show stores where the user is an employee (with a visual "Empleado" badge)

- Feature: Activity log constants — Path: `features/activity-log/constants/activity-log-ui.constants.ts`
  - Add EMPLOYEE_INVITED, EMPLOYEE_ACCEPTED, EMPLOYEE_UPDATED, EMPLOYEE_REMOVED entity/action constants

- Feature: Orders admin page (owner-only gating example) — Path: `app/[locale]/(private)/stores/[subdomain]/orders/page.tsx`
  - Also calls `getOwnedStoreBySubdomainData` — needs to be updated to use the new access context

- Feature: Employees "Coming Soon" page — Path: `app/[locale]/(private)/stores/[subdomain]/operations/employees/page.tsx`
  - This is the placeholder this feature will replace

- Feature: Store admin sidebar — Path: `features/stores/components/store-admin-sidebar.tsx`
  - Must conditionally hide sidebar sections based on employee permissions

---

## Visual Assets

### Files Provided:
No visual assets provided (bash check confirmed no files in planning/visuals/).

---

## Requirements Summary

### Functional Requirements

**Schema (new models — nothing employee-related exists in V4 schema today):**
- `StoreEmployee` model: `id`, `storeId`, `userId`, `role` (MANAGER | EMPLOYEE), `can_create_orders`, `can_update_orders`, `can_create_products`, `can_update_products`, `can_manage_stock`, `can_process_refunds`, `can_view_reports`, `can_manage_employees`, `can_manage_branches`, `can_manage_store`, `is_active`, `position`, `department`, `salary`, `hired_at`, `fired_at`, `notes`, `created_at`, `updated_at`. Unique constraint on `(storeId, userId)`.
- `StoreInvitation` model: `id` (cuid), `storeId`, `invitedByUserId`, `email`, `role`, `token` (unique, cuid), `status` (PENDING | ACCEPTED | CANCELLED | EXPIRED), `expiresAt`, `acceptedAt`, `created_at`, `updated_at`. The token is what goes in the invitation email link.
- New enums: `StoreEmployeeRole` (MANAGER, EMPLOYEE), `StoreInvitationStatus` (PENDING, ACCEPTED, CANCELLED, EXPIRED).
- Note: OWNER is not stored in `StoreEmployee`; ownership is always derived from `Store.ownerId`. The enum excludes OWNER.

**Invitation flow:**
- Owner (or employee with `can_manage_employees`) enters an email address and selects a role on the Employees admin page.
- System checks subscription: FREE plan enforces max 1 active employee per store (counting both existing employees and pending invitations). PRO plan is unlimited. If the limit is reached, the invite action is rejected with a clear error.
- System creates a `StoreInvitation` record with a unique token and `expiresAt` of 7 days from now.
- System sends an invitation email (new React email template) to the provided address containing the accept link: `/invite/[token]`.
- Owner sees pending invitations in the employees list (visually differentiated from active employees).
- Owner can cancel a pending invitation (sets status to CANCELLED).
- Owner can resend a pending invitation (resets `expiresAt` to 7 days from now and sends email again).

**Invitation acceptance flow:**
- Recipient opens the `/invite/[token]` URL.
- System validates the token: if EXPIRED, ACCEPTED, or CANCELLED → show an appropriate error page.
- If the recipient is not authenticated → redirect to login/signup with the token preserved (e.g., `?invite_token=[token]` in the return URL).
- If the recipient signs up via the invitation link, the full regular signup flow applies including Terms & Conditions acceptance. No steps are skipped.
- After authentication, redirect to the `/invite/[token]` accept confirmation page showing store name, inviting user name, and the offered role.
- Recipient can Accept or Decline.
- On Accept: create the `StoreEmployee` record, mark the invitation as ACCEPTED, log an activity entry, send a notification to the store owner.
- On Decline: mark the invitation as DECLINED (or just CANCELLED from recipient side).

**Employee management (admin panel):**
- The employees list page at `/stores/[subdomain]/operations/employees` replaces the current "Coming Soon" page.
- Lists active employees with: avatar, name, email, role badge, active status, date hired, position, department. Actions per row: Edit, Remove.
- Lists pending invitations in a separate section (or tab): email, role, sent date, expiry, with Cancel and Resend actions.
- Create invitation: dialog/form with email input, role selector (MANAGER | EMPLOYEE), and permission checkboxes (pre-filled by role default, editable).
- Edit employee: dialog/form with role selector and all 10 permission toggles. Saving updates `StoreEmployee`.
- Remove employee: sets `is_active = false` and `fired_at = now()`. Does not delete the record (soft delete).

**Access context and admin panel gating:**
- The store admin layout (`app/[locale]/(private)/stores/[subdomain]/layout.tsx`) must be updated to use a new `getStoreAccessContextData` function that: checks if the user is the owner (returns `{ isOwner: true }`) OR is an active `StoreEmployee` of that store (returns `{ isOwner: false, permissions: {...} }`). Returns null if neither.
- If the access context is null → `notFound()`.
- The store admin sidebar conditionally hides nav items based on the access context.
- Individual admin pages that previously called `getOwnedStoreBySubdomainData` must be updated to use the access context or a new accessor.
- Employees cannot access pages for which they lack the corresponding permission (return 403 / notFound).

**Employee stores in stores list:**
- The `/stores` page (stores list) must show stores where the user is an active employee, visually differentiated with a badge (e.g., "Empleado") vs. stores the user owns.

**HR fields:**
- `position` (String, optional): job title within the store (e.g., "Cajero", "Encargado de turno").
- `department` (String, optional): department label.
- `salary` (Float, optional): numerical salary value (no currency enforcement at model level).
- These fields are editable from the Edit Employee form.

**Activity logging:**
- Log entries for: employee invited, invitation accepted, invitation cancelled, employee edited, employee removed.

### Reusability Opportunities

- The backup's `EmployeesTable`, `EditEmployeeButton`, `DeleteEmployeeButton`, and permission data functions are direct references — adapt to V4 patterns (no classes, types in `types/`, components call actions only).
- The `ButtonWithPopup` global component used in the backup's `CreateEmployeeButton` may be reusable for the invite form trigger.
- The `DataTable` global component (`features/global/components/`) for the employees table.
- The `EmailChangeRequest` token-expiry pattern as structural reference for `StoreInvitation`.
- Existing email templates as style and structure reference for the new invitation email.
- The `actionWrapper` and `formatSuccessResponse` global utilities (same pattern the backup uses).

### Scope Boundaries

**In Scope:**
- `StoreInvitation` and `StoreEmployee` Prisma models + migration.
- Send invitation email with token link (new React email template).
- `/invite/[token]` accept/decline page (public route, redirects to auth if needed).
- T&C acceptance during signup when coming from invitation link (no step skipped).
- Employees admin page: list active employees + pending invitations, invite, edit, remove.
- Soft removal of employees (`is_active = false`, `fired_at`).
- Cancel and resend pending invitations.
- Role-based permission defaults (MANAGER = all on, EMPLOYEE = orders only).
- 10 granular permission toggles per employee.
- Admin panel access for employees (same URLs, filtered by permissions).
- Store admin sidebar conditional rendering based on permissions.
- Employee stores appearing in `/stores` list with visual differentiation.
- Subscription plan enforcement: FREE = max 1 active employee, PRO = unlimited.
- HR fields: position, department, salary.
- Activity log entries for all employee events.

**Out of Scope:**
- Contracts system (upload, assign, sign, reject — full feature from backup).
- Employee self-removal ("leave store" action).
- Ownership transfer (changing `Store.ownerId`).
- OWNER as an assignable employee role (OWNER is always derived from `Store.ownerId`).
- Employee salary payment tracking or payroll.
- Supplier management and purchase orders (separate upcoming feature).
- Bulk invite (multiple emails at once).
- Per-branch employee assignment (employees have store-level permissions only).
- Employee shift scheduling.
- Real-time notifications (e.g., Supabase Realtime) for invitation acceptance — fire-and-forget email to owner is sufficient.
- CSV export of employee list.
- Employee-facing "my stores I work at" dedicated section (covered by the `/stores` list badge approach).

### Technical Considerations

- V4 schema uses String cuid IDs everywhere (`Store.ownerId`, `User.id`, etc.) — new models must follow the same convention (cuid IDs, not autoincrement integers as in the backup).
- The store admin layout change is the highest-risk area: touching it affects every store admin page. The new access context must be designed carefully to not regress the owner experience.
- The `getStoreAccessContextData` function must be performant (single query joining Store + StoreEmployee) since it runs on every admin page load.
- Invitation tokens must be cryptographically random and single-use (mark ACCEPTED on first use).
- The `/invite/[token]` route is a public route (no auth required to land on it) but auth is required to accept.
- Invitation expiry check must happen server-side on every load of the accept page, not just at send time.
- The FREE plan employee limit must count both `is_active = true` StoreEmployee records AND PENDING StoreInvitations to prevent circumventing the limit via simultaneous pending invites.
- Yup validation schemas needed: invite form (email, role), edit employee form (role, permissions, HR fields).
- Similar patterns to follow: `features/auth/actions/`, `features/stores/actions/`, `features/sales/actions/` for action → service → data layering.
