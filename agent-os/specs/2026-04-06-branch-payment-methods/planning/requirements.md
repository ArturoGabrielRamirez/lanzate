# Requirements: Branch Payment Methods

## Context

The project currently has a `StorePaymentMethod` model in Prisma tied to `storeId`. During the previous branch (`feature/store-branch-setup`) we decided NOT to touch Prisma, deferring the migration to this feature branch. The core insight is that a store owner may have a card reader (posnet) in one branch but not another, so payment methods must be configured per branch, not per store.

The POS (`features/sales`) already has a hardcoded array of payment methods in `constants/checkout-form.ts`. Once this feature is done, the POS should fetch the enabled payment methods from the real branch configuration instead.

## What needs to happen

### 1. Prisma migration
- Rename/replace `StorePaymentMethod` (currently tied to `storeId`) with `BranchPaymentMethod` tied to `branchId`
- The existing `StorePaymentMethod` table (`store_payment_methods`) should be dropped or migrated
- New model: `BranchPaymentMethod` with fields: `id`, `branchId`, `method` (OrderPaymentMethod enum), `label` (optional display override), `isEnabled`, `surchargeRate` (Decimal, default 0), `createdAt`, `updatedAt`
- Unique constraint on `(branchId, method)`
- Relation: `Branch` hasMany `BranchPaymentMethod`

### 2. Backend (three-layer architecture: actions → services → data)
- `get-branch-payment-methods.action.ts` — returns the enabled payment methods for a branch
- `update-branch-payment-methods.action.ts` — upserts the full payment methods configuration for a branch (enable/disable, label override, surcharge rate)
- Corresponding services and data layers

### 3. UI — Edit Branch Form (new step)
- Add a new step (step 6) to the edit branch multi-step form: "Métodos de pago"
- The step lets the user toggle each `OrderPaymentMethod` (CASH, CARD, TRANSFER, MERCADOPAGO, OTHER, ACCOUNT) on/off
- Each enabled method can optionally have a custom label and a surcharge rate (%)
- The new step should integrate with the existing `CreateBranchContext`/`EditBranchFormContent` pattern
- The step should be added to `create-branch-form/steps/` and exported from the steps index

### 4. Setup checklist update
- `get-main-branch-setup-status` action/data: add `hasPaymentMethods` flag (true if at least one method is enabled)
- `BranchSetupChecklist` component: add a new checklist item for payment methods pointing to step 6 of `EditBranchForm`
- i18n keys for the new checklist item

### 5. POS integration
- Replace the hardcoded `PAYMENT_METHODS` constant in `features/sales/constants/checkout-form.ts` with a fetch from `get-branch-payment-methods.action`
- The POS checkout should only show the payment methods that are enabled for the current branch
- If no methods are configured, fall back to showing all methods (safe default)

## Available enums (already in Prisma)
```
enum OrderPaymentMethod {
  CASH
  CARD
  TRANSFER
  MERCADOPAGO
  OTHER
  ACCOUNT  // Cuenta corriente
}
```

## Key files to reference
- `prisma/schema.prisma` — current `StorePaymentMethod` model and `Branch` model
- `features/stores/components/edit-branch-form/edit-branch-form-content.tsx` — step structure
- `features/stores/components/create-branch-form/steps/` — existing step components
- `features/stores/components/branch-setup-checklist.tsx` — checklist pattern
- `features/stores/actions/get-main-branch-setup-status.action.ts` — setup status pattern
- `features/sales/constants/checkout-form.ts` — hardcoded PAYMENT_METHODS
- `features/sales/components/checkout-form/steps/checkout-payment-step.tsx` — POS payment step

## Out of scope
- Surcharge calculation in order totals (future)
- Per-method icons/logos in the POS UI (future)
- MERCADOPAGO online payment gateway integration (separate feature)
