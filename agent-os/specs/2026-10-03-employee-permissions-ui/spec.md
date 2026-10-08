# Specification: Employee Permissions UI + Expiry Corrections

## Goal

Audit and fix the entire employee permissions system: close UI gaps where employees bypass or are incorrectly blocked by permissions, fix the POS store list so employees can actually use it, introduce a proper `CARGA_ERRONEA` batch cancellation flow without financial impact, add `can_manage_promotions` as a delegable permission, and allow adding expiry batches directly from the product edit form.

## User Stories

- As an employee, I want to open the POS and see the store I work at, so I can process sales without needing to be an owner.
- As an employee with product update rights, I want to browse the product catalog even if I can't create products, so I can do my job.
- As an owner, I want to delegate promotion management to a trusted employee, so I don't need to be present for every campaign change.
- As an employee, I want to report a batch that was loaded by mistake without it showing up as a financial loss, so the store's balance stays accurate.
- As an owner, I want to approve a "carga errónea" report and have it cancel the batch cleanly, so inventory and accounts reflect reality.
- As an employee with stock management rights, I want to add a batch directly from the product edit form, so I don't have to navigate away to `/operations/expiry`.

## Specific Requirements

---

### 1. POS — Include Employee Stores

**Problem:** `findUserPosStoresData` filters `where: { ownerId: userId }` — employees see an empty store list and cannot use POS.

**Fix in `features/stores/data/find-user-pos-stores.data.ts`:**
- Change the query to `OR: [{ ownerId: userId }, { employees: { some: { userId } } }]`
- Include the same `posSettings` select fields as today for both owned and employee stores.
- Return type and shape stay identical — the service and action above are unaffected.

**No changes needed** to `get-user-pos-stores.service.ts`, `get-pos-stores.action.ts`, or the POS UI — the fix is entirely in the data layer.

---

### 2. Products Page Gate — Fix Semantic Guard

**Problem:** `/products` page uses `requireStoreAccess(subdomain, userId, 'can_create_products')`. An employee with `can_update_products` only (no create rights) is blocked from viewing the catalog entirely.

**Fix in `app/[locale]/(private)/stores/[subdomain]/products/page.tsx`:**
- Replace the single-permission guard with a multi-permission check:
  - Access is granted if the user is an owner OR has at least one of `can_create_products`, `can_update_products`.
- Use `getStoreAccessContextData` directly (same pattern as `/analytics`) and render `StoreAccessDenied` if neither permission is present and user is not owner.
- Pass `canCreateProducts` and `canDeleteProducts` booleans down to `ProductListFetcher` so the "Nueva variante" button and delete buttons are conditionally rendered.

**In the sidebar** (`store-admin-sidebar.tsx` and `store-side-nav.tsx`):
- The Products nav item currently shows for `can_create_products OR can_update_products OR can_manage_stock` — this is correct, leave it.

---

### 3. Product List & Detail — Action Button Gates

**Problem:** Multiple action buttons in `ProductCardRow` and `VariantDetailActionsCard` are visible to all employees with no permission check.

**`ProductCardRow` — changes:**
- Derive `canEdit`, `canDelete`, `canDuplicate` from the server component (`ProductListFetcher`) using `getStoreAccessContextData` (already React `cache()` — no extra DB call).
  - `canEdit = isOwner || can_update_products`
  - `canDelete = isOwner || can_update_products`
  - `canDuplicate = isOwner || can_create_products`
- Pass all three booleans as props to `ProductCardRow`.
- Hide/omit the Edit button+item, Duplicate button+item, and Delete button+item when the corresponding flag is false.
- Transfer stock button stays visible to all (it's a stock operation, but the server action guards it separately and it's low-risk).

**`AddProductButtonGate` — changes:**
- Accept a new `canCreate: boolean` prop.
- When `canCreate` is false: render nothing (the button is not shown at all — no tooltip needed since the user simply doesn't see it, consistent with how `can_create_products` hides the Products nav item in some configurations).
- The limit gate continues to apply when `canCreate` is true.

**`VariantDetailActionsCard` — changes:**
- Add `canEdit: boolean` prop (default `true`) alongside the existing `canEdit`.
- Hide "Editar variante" and "Editar producto" buttons when `canEdit` is false.
- `VariantDetailActionsFetcher` derives `canEdit = isOwner || can_update_products` (same derivation as `canDelete`, same parallel call pattern already in place).

**`VariantCardRow` in product detail — already done** (previous branch): `canDelete` is implemented. No additional edit gate needed there since the card links to the variant detail page which has its own gate.

---

### 4. Promotions — Add `can_manage_promotions` Permission

**Schema changes (Prisma migration):**
- Add `can_manage_promotions Boolean @default(false)` to `StoreEmployee`.
- Add `can_manage_promotions Boolean @default(false)` to `StoreInvitation`.

**Code changes:**
- Add `can_manage_promotions` to `StoreEmployeePermissions` Pick in `features/employees/types/employee.types.ts`.
- Add to `InviteEmployeePayload` and `EditEmployeePayload`.
- Update invite and edit employee forms/schemas to include the new toggle.
- Update `app/[locale]/(private)/stores/[subdomain]/promotions/page.tsx`:
  - Replace `if (!accessContext.isOwner)` with `if (!accessContext.isOwner && !accessContext.permissions.can_manage_promotions)`.
- Update sidebar visibility check for the promotions nav item to include `can_manage_promotions`.

**Label in the UI:** "Gestionar campañas y promociones" — shown under the Operations or Products section in the invite/edit dialog.

---

### 5. Expiry — `CARGA_ERRONEA` Batch Cancellation

**Concept:** A batch that was entered by mistake (wrong product, wrong quantity, wrong date) should be cancellable by an employee with approval from the owner. Unlike `PERDIDA_TOTAL`, there is no financial cost — the stock simply never existed as far as the business is concerned.

**Schema changes (same Prisma migration as above):**
- Add `CARGA_ERRONEA` to the `BatchAdjustmentType` enum.

**Approve service changes (`approve-batch-adjustment.service.ts`):**
- Add `CARGA_ERRONEA` case: set `batch.quantity = 0`, sync `VariantInventory` DOWN by the original quantity (same deduction logic as `PERDIDA_TOTAL`), but do NOT use `costAmount` (leave null) and do NOT create any financial/accounting record.
- The `costAmount` field is already optional in the schema — no change needed there.
- The `reason` field remains required (the employee must explain what was loaded by mistake).

**UI — report dialog:**
- Add `CARGA_ERRONEA` as a 4th option in the "Reportar" dropdown/select in `batch-row-actions.tsx`.
- Label: "Error de carga" with a brief description: "El lote fue ingresado por error. No genera impacto económico."
- When `CARGA_ERRONEA` is selected: hide the `costAmount` field (not applicable), keep `reason` required.
- Owner approval flow (PENDING → APPROVED) is identical to the other types — no UI changes to the approval step.

---

### 6. Expiry — Inline Batch Creation from Product Edit Form

**Problem:** When `tracksExpiry = true`, the product edit form shows stock as disabled and a link to `/operations/expiry`. To add the first batch, the employee must navigate away.

**Feature:** Add a collapsible "Agregar lote" section at the bottom of the product edit form, visible only when `tracksExpiry = true` and the current user has `can_manage_stock` (or is owner).

**Implementation:**
- The section appears below the existing "Stock" field area (which remains disabled when tracking is active).
- Fields: `expiryDate` (required), `quantity` (required), `batchCode` (optional) — same as the existing batch creation dialog in the expiry table.
- On submit: if the batch fields are populated, call `createBatchAction` from the product edit form's server action — do it as a separate action call after the product save, not inside the same transaction.
- If the batch section is left empty, skip batch creation silently.
- Use the same `Collapsible` pattern used elsewhere in the app.
- Gate rendering with `canManageStock: boolean` prop passed from the server component that loads the product edit page.

---

### 7. Permission Labels — Clarity Review

Review the invite/edit employee dialog to ensure labels accurately describe what each permission gates:

| Permission | Current label (approx) | Revised label |
|-----------|------------------------|---------------|
| `can_create_products` | Crear productos | Crear productos |
| `can_update_products` | Modificar productos | Editar y eliminar productos |
| `can_manage_stock` | Gestionar stock | Gestionar stock y vencimientos |
| `can_create_orders` | Crear órdenes | Crear órdenes |
| `can_update_orders` | Modificar órdenes | Modificar y cancelar órdenes |
| `can_process_refunds` | Procesar reembolsos | Procesar reembolsos |
| `can_view_reports` | Ver reportes | Ver reportes y estadísticas |
| `can_manage_employees` | Gestionar empleados | Gestionar empleados |
| `can_manage_branches` | Gestionar sucursales | Gestionar sucursales |
| `can_manage_store` | Configurar tienda | Configuración general de tienda |
| `can_manage_promotions` | _(nuevo)_ | Gestionar campañas y promociones |

Update `features/employees/components/invite-employee-dialog.tsx` and `edit-employee-dialog.tsx` with these labels.

---

## Prisma Migration

One migration file covers both changes:
```sql
ALTER TABLE "store_employees" ADD COLUMN "can_manage_promotions" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "store_invitations" ADD COLUMN "can_manage_promotions" BOOLEAN NOT NULL DEFAULT FALSE;
-- BatchAdjustmentType enum already handled by Prisma migration generation
```

Run via `bunx prisma migrate dev --name employee-permissions-promotions-and-carga-erronea`.

---

## Existing Code to Leverage

**`getStoreAccessContextData` in `features/stores/data/get-store-access-context.data.ts`**
- Already wrapped with React `cache()` — safe to call in multiple server components within the same request without extra DB round-trips.
- Use in the products page fix and the product edit form gate.

**`requireStoreAccess` in `features/stores/services/require-store-access.service.ts`**
- Accepts an optional permission key; continues to be used for single-permission pages.
- For multi-permission pages, use `getStoreAccessContextData` directly and check manually.

**`BatchAdjustmentType` enum handling in `approve-batch-adjustment.service.ts`**
- The existing `switch` statement is the correct extension point for `CARGA_ERRONEA` — add a new `case` there.
- `PERDIDA_TOTAL` logic is the model to follow: zero the batch quantity and sync `VariantInventory`. Omit `costAmount` creation.

**Product edit form (server action + form component)**
- Identify the existing `updateProductAction` (or equivalent) and the form that calls it.
- The inline batch creation calls `createBatchAction` separately after product save — do not merge into a single transaction.

**`can_manage_stock` gate in sidebar**
- Already gates the Vencimientos nav item in both `store-admin-sidebar.tsx` and `store-side-nav.tsx` — no change needed there.

---

## Out of Scope

- `can_manage_branches` / `can_manage_employees` / `can_manage_store` permission logic — already correct.
- POS settings page (`/settings/pos`) — owner-only, intentional.
- Operations > Inicio sub-page — owner-only, intentional.
- `isOwnerOrAdmin` in the expiry approve flow — correctly restricts batch approval to owners only; employees can report but not approve.
- New Navi AI tools for promotions or expiry.
- GDPR anonymization or analytics V2.
- Fix for old batches with `variant_id = null` (SQL one-time fix — separate task, done outside a branch).
- Barcode lookup, crop V2, ESLint conventions.
