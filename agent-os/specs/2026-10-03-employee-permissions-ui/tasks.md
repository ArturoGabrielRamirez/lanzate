# Tasks: Employee Permissions UI + Expiry Corrections

## Phase 1 — POS & Products Page Gate (no migration)

- [x] **1.1** Fix `features/stores/data/find-user-pos-stores.data.ts`: change `where: { ownerId: userId }` to `where: { OR: [{ ownerId: userId }, { employees: { some: { userId } } }] }`. No other files change.

- [x] **1.2** Fix `app/[locale]/(private)/stores/[subdomain]/products/page.tsx`: replace `requireStoreAccess(..., 'can_create_products')` with `getStoreAccessContextData` + manual check `isOwner || can_create_products || can_update_products`. Render `StoreAccessDenied` if none match. Derive `canCreate`, `canEdit`, `canDelete`, `canDuplicate` and pass them down to `ProductListFetcher`.

- [x] **1.3** Update `features/products/components/product-list-fetcher.tsx` (or equivalent server component that renders `ProductCardRow`): accept and forward `canCreate`, `canEdit`, `canDelete`, `canDuplicate` props to each `ProductCardRow`.

- [x] **1.4** Update `features/products/components/product-card-row.tsx`: accept `canEdit`, `canDelete`, `canDuplicate` boolean props (all default `true`). Hide/omit Edit, Delete, Duplicate buttons in both DropDrawer and desktop button row when the corresponding flag is false.

- [x] **1.5** Update `features/products/components/add-product-button-gate.tsx`: accept `canCreate: boolean` prop. When `false`, render `null`.

- [x] **1.6** Update `features/products/types/` (whichever types file covers `ProductCardRowProps` and `AddProductButtonGateProps`): add the new boolean props.

- [x] **1.7** Update `features/products/components/admin-detail/variant-detail-actions-fetcher.tsx`: derive `canEdit = isOwner || can_update_products` alongside the existing `canDelete` (reuse the same parallel call). Pass `canEdit` to `VariantDetailActionsCard`.

- [x] **1.8** Update `features/products/components/admin-detail/variant-detail-actions-card.tsx`: accept `canEdit: boolean` (default `true`). Hide "Editar variante" and "Editar producto" buttons when `canEdit` is false.

- [x] **1.9** Add `canEdit` to the relevant interface in `features/products/types/components.ts`.

---

## Phase 2 — Prisma Migration

- [x] **2.1** Add to `prisma/schema.prisma`:
  - `CARGA_ERRONEA` value to `BatchAdjustmentType` enum.
  - `can_manage_promotions Boolean @default(false)` field to `StoreEmployee` model.
  - `can_manage_promotions Boolean @default(false)` field to `StoreInvitation` model.

- [ ] **2.2** Run `bunx prisma migrate dev --name employee-permissions-promotions-and-carga-erronea`. Verify generated migration SQL is correct. Run `bunx prisma generate`.
  > **Note:** Schema edits and `bunx prisma generate` are done. This interactive migration must be run manually by the developer.

---

## Phase 3 — Promotions Permission

- [x] **3.1** Add `can_manage_promotions` to `StoreEmployeePermissions` Pick in `features/employees/types/employee.types.ts`.

- [x] **3.2** Add `can_manage_promotions: boolean` to `InviteEmployeePayload` and `EditEmployeePayload` in the same file.

- [x] **3.3** Update `features/employees/schemas/employee.schema.ts`: add `can_manage_promotions` boolean field to both invite and edit schemas.

- [x] **3.4** Update `features/employees/components/invite-employee-dialog.tsx`: add toggle for `can_manage_promotions` with label "Gestionar campañas y promociones". Review and update ALL permission labels per the table in the spec (§7).
  > Permission labels updated in `PERMISSION_LABELS` constant; invite dialog consumes `PERMISSION_KEYS = Object.keys(PERMISSION_LABELS)` so it picks up the new field automatically.

- [x] **3.5** Update `features/employees/components/edit-employee-dialog.tsx`: same as above.

- [x] **3.6** Update `app/[locale]/(private)/stores/[subdomain]/promotions/page.tsx`: replace `if (!accessContext.isOwner)` with `if (!accessContext.isOwner && !accessContext.permissions.can_manage_promotions)`.

- [x] **3.7** Update sidebar visibility for promotions nav item in `features/stores/components/store-admin-sidebar.tsx` and `features/stores/components/store-side-nav.tsx`: add `can_manage_promotions` to the `canSeeSection` call for promotions.

---

## Phase 4 — CARGA_ERRONEA Expiry Flow

- [x] **4.1** Update `features/product-expiry/services/approve-batch-adjustment.service.ts`: add `CARGA_ERRONEA` case in the switch. Logic: set `batch.quantity = 0`, decrement `VariantInventory` by the original quantity (same as `PERDIDA_TOTAL`), but `costAmount` stays null — no financial record created.

- [x] **4.2** Update `features/product-expiry/components/batch-row-actions.tsx`: add `CARGA_ERRONEA` as a 4th report option. Label: "Error de carga". Description: "El lote fue ingresado por error. No genera impacto económico." When selected: hide the `costAmount` field, keep `reason` required.
  > Implemented in `features/product-expiry/components/report-batch-dialog.tsx` (the actual component that owns the report form).

- [x] **4.3** Update any i18n message files if batch type labels are translated. Add keys for `CARGA_ERRONEA` display label and description.

---

## Phase 5 — Inline Batch Creation from Product Edit Form

- [x] **5.1** Identify the server component that renders the product edit page (`app/[locale]/(private)/stores/[subdomain]/products/[productId]/edit` or equivalent). Derive `canManageStock = isOwner || can_manage_stock` using `getStoreAccessContextData` and pass it to the edit form.
  > `canManageStock` is derived on the products list page and threaded through `ProductListFetcher` → `ProductListContainer` → `ProductCardRow` → `EditProductForm`.

- [x] **5.2** In `features/products/components/edit-form/edit-product-form-content.tsx` (or the relevant edit form component): add a `canManageStock: boolean` prop. When the product has `tracksExpiry = true` and `canManageStock = true`, render a collapsible "Agregar lote" section at the bottom.

- [x] **5.3** The collapsible batch section contains: `expiryDate` (required date picker), `quantity` (required number), `batchCode` (optional text). Use the `Collapsible` component matching the existing pattern.

- [x] **5.4** On product edit form submit: if the batch fields are populated, call `createBatchAction` as a separate call after the product save. If the batch section is empty/untouched, skip silently.

- [x] **5.5** Add any needed types to `features/products/types/` for the batch section props.

---

## Phase 6 — Permission Label Review

- [x] **6.1** Verify all permission toggle labels in both invite and edit employee dialogs match the revised table from the spec (this overlaps with tasks 3.4 and 3.5 — mark done when those are complete and labels are verified).

---

## Notes

- React `cache()` on `getStoreAccessContextData` means calling it in multiple server components within one request costs only 1 DB query — no need to thread a result object through props.
- Default `true` on all new `can*` boolean props preserves existing owner behavior without requiring callers to pass the prop explicitly.
- The `isOwnerOrAdmin` flag in the expiry approve flow (`approve-batch-adjustment.action.ts`) correctly restricts PENDING → APPROVED to owners only. Do not change this.
- POS settings page (`/settings/pos`) remains owner-only — intentional.
- The fix for old `ProductBatch` rows with `variant_id = null` is a SQL one-time task outside this branch.
