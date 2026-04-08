# Specification: Branch Payment Methods

## Goal
Move payment method configuration from store-level to branch-level so each branch can independently enable/disable payment methods, set custom labels, and define surcharge rates. Integrate the configuration into the branch setup flow and the POS checkout.

## User Stories
- As a store owner, I want to configure which payment methods each branch accepts so that branches with different hardware (e.g., card reader in one, not another) reflect reality.
- As a store owner, I want to see a checklist reminder to configure payment methods for my main branch so I don't forget during setup.
- As a cashier, I want the POS checkout to only show the payment methods enabled for the branch I'm working in so I don't accidentally select an unavailable method.

## Specific Requirements

**Prisma migration: StorePaymentMethod to BranchPaymentMethod**
- Drop the `StorePaymentMethod` model (table `store_payment_methods`) and remove its relation from the `Store` model
- Create a new `BranchPaymentMethod` model mapped to `branch_payment_methods` with fields: `id` (cuid), `branchId`, `method` (OrderPaymentMethod enum), `label` (optional String), `isEnabled` (Boolean, default true), `surchargeRate` (Decimal(5,4), default 0), `createdAt`, `updatedAt`
- Add `@@unique([branchId, method])` and `@@index([branchId])`
- Add `paymentMethods BranchPaymentMethod[]` relation on the `Branch` model
- Use `@map` snake_case conventions consistent with existing schema (e.g., `branch_id`, `is_enabled`, `surcharge_rate`)
- Migration should be a single Prisma migration file; no data migration needed since `StorePaymentMethod` has no production data yet

**Backend: get-branch-payment-methods action (read path)**
- Action at `features/stores/actions/get-branch-payment-methods.action.ts` using `actionWrapper` pattern from `get-main-branch-setup-status.action.ts`
- Auth check via `requireAuth`, then verify store ownership with `getOwnedStoreByIdData` before returning data
- Data layer at `features/stores/data/get-branch-payment-methods.data.ts` querying `BranchPaymentMethod` filtered by `branchId` and `isEnabled: true`
- Service layer is pass-through since there is no business logic beyond auth; follow existing pattern of action calling data directly when service adds no value
- Return type: array of `{ id, method, label, isEnabled, surchargeRate }`

**Backend: update-branch-payment-methods action (write path)**
- Action at `features/stores/actions/update-branch-payment-methods.action.ts` accepting `branchId`, `storeId`, and an array of payment method configs
- Validation schema at `features/stores/schemas/branch-payment-methods.schema.ts` using Yup: array of objects with `method` (oneOf OrderPaymentMethod values), `isEnabled` (boolean), `label` (optional string, max 50 chars), `surchargeRate` (number, min 0, max 1)
- Data layer uses `prisma.$transaction` with `upsert` for each method in the array, keyed on `(branchId, method)` unique constraint
- Auth check and store ownership verification identical to get action
- Type definitions in `features/stores/types/branch-payment-methods.types.ts`

**UI: PaymentMethodsStep (step 6 in edit/create branch form)**
- New step component at `features/stores/components/create-branch-form/steps/payment-methods-step.tsx` following the `ContactStep` pattern: `useCreateBranchContext`, `useFormStepSync`, `FormProvider` with yup resolver
- Display all six `OrderPaymentMethod` values as toggleable rows (Switch component); each row shows the method's default label with an optional custom label input and surcharge rate input (%) that appear when enabled
- Use i18n keys under `store.create.branch.steps.paymentMethods` for title, description, method labels, and field labels
- Add `paymentMethods` to `CreateBranchFormState` interface in `create-branch-form.types.ts` with type `CreateBranchPaymentMethods` (array of `{ method, isEnabled, label, surchargeRate }`)
- Export from `steps/index.ts` and add as `<Step>` in both `EditBranchFormContent` (step 6) and `CreateBranchFormContent`
- Step is always valid (all methods disabled is a valid state; the checklist handles the nudge)

**Setup checklist: hasPaymentMethods flag**
- Add `hasPaymentMethods` boolean to `MainBranchSetupStatus` type in `branch-setup.types.ts`
- In `get-main-branch-setup-status.data.ts`, add a `_count` or `some` query on `BranchPaymentMethod` where `isEnabled: true` for the main branch; set `hasPaymentMethods = count > 0`
- Update the completeness check in `BranchSetupChecklist` to include `hasPaymentMethods` in the "all complete" condition
- Add a new checklist item with `CreditCard` icon (from lucide-react) pointing to step 6, with i18n keys `store.branchSetup.items.paymentMethods.label` and `.description`
- Update both `messages/es.json` and `messages/en.json` with the new i18n keys

**POS integration: dynamic payment methods in checkout**
- In `CheckoutPaymentStep`, replace the hardcoded `PAYMENT_METHODS` constant with methods fetched from `get-branch-payment-methods.action` for the current branch
- Pass the enabled methods as a prop to `CheckoutPaymentStep` from the parent, or fetch them in the POS checkout provider and store in context
- If no `BranchPaymentMethod` records exist for the branch (unconfigured), fall back to the full `OrderPaymentMethod` enum as the default set
- Update `methodLabels` to prefer the custom `label` from `BranchPaymentMethod` when present, falling back to the i18n default
- Remove or deprecate the hardcoded `PAYMENT_METHODS` constant from `features/sales/constants/checkout-form.ts`

## Existing Code to Leverage

**`StorePaymentMethod` model in `prisma/schema.prisma` (lines 314-330)**
- Exact field structure to replicate for `BranchPaymentMethod`, just replacing `storeId`/`store` with `branchId`/`branch`
- Same `surchargeRate` Decimal(5,4) precision and `@@unique` constraint pattern

**`ContactStep` component (`create-branch-form/steps/contact-step.tsx`)**
- Template for the new `PaymentMethodsStep`: same `useCreateBranchContext`, `useFormStepSync`, `FormProvider` + yup resolver pattern
- Same layout structure with title/description header and form fields below

**`get-main-branch-setup-status.action.ts` and `.data.ts`**
- Action pattern with `actionWrapper`, `requireAuth`, `getOwnedStoreByIdData` ownership check to replicate for both new actions
- Data function shows how to query the main branch and compute boolean flags; extend with `paymentMethods` count

**`BranchSetupChecklist` component (`branch-setup-checklist.tsx`)**
- Existing pattern for adding checklist items: push to `items[]` array with icon, label, description, step number
- Same `EditBranchForm` with `initialStep` prop for the CTA button

**`CheckoutPaymentStep` (`checkout-form/steps/checkout-payment-step.tsx`)**
- Current hardcoded `PAYMENT_METHODS` array and `methodLabels` record to replace with dynamic data
- Shows the exact integration point: the `<select>` options list and label map

## Out of Scope
- Surcharge calculation applied to order totals (future feature)
- Per-method icons or logos in the POS UI
- MercadoPago online payment gateway integration (separate feature)
- Migrating existing `StorePaymentMethod` data (no production data exists)
- Per-method transaction fee tracking or reporting
- Payment method ordering/sorting preferences
- Branch-specific currency configuration
