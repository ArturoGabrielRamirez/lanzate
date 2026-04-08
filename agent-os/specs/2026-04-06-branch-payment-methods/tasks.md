# Task Breakdown: Branch Payment Methods

## Overview
Total Tasks: 5 Task Groups, 30 sub-tasks

Move payment method configuration from store-level to branch-level. Each branch independently enables/disables payment methods, sets custom labels, and defines surcharge rates. Integrates into the branch setup flow and POS checkout.

## Task List

### Database Layer

#### Task Group 1: Prisma Schema Migration
**Dependencies:** None

- [x] 1.0 Complete database migration from StorePaymentMethod to BranchPaymentMethod
  - [x] 1.1 Write 3 focused tests for BranchPaymentMethod model
    - Test that a BranchPaymentMethod can be created with valid fields (branchId, method, label, isEnabled, surchargeRate)
    - Test that the unique constraint on (branchId, method) prevents duplicates
    - Test that the Branch -> BranchPaymentMethod relation returns associated records
  - [x] 1.2 Remove StorePaymentMethod model from `prisma/schema.prisma`
    - Remove the `StorePaymentMethod` model definition (lines ~314-330)
    - Remove the `paymentMethods StorePaymentMethod[]` relation from the `Store` model
    - Remove any imports or references to StorePaymentMethod in existing code
  - [x] 1.3 Create BranchPaymentMethod model in `prisma/schema.prisma`
    - Fields: `id String @id @default(cuid())`, `branchId String @map("branch_id")`, `method OrderPaymentMethod`, `label String?`, `isEnabled Boolean @default(true) @map("is_enabled")`, `surchargeRate Decimal @default(0) @db.Decimal(5,4) @map("surcharge_rate")`, `createdAt DateTime @default(now()) @map("created_at")`, `updatedAt DateTime @updatedAt @map("updated_at")`
    - Add relation: `branch Branch @relation(fields: [branchId], references: [id], onDelete: Cascade)`
    - Add `@@unique([branchId, method])` and `@@index([branchId])`
    - Add `@@map("branch_payment_methods")`
  - [x] 1.4 Add paymentMethods relation on Branch model
    - Add `paymentMethods BranchPaymentMethod[]` to the `Branch` model
  - [x] 1.5 Generate Prisma migration (ask user before running)
    - Run `bunx prisma migrate dev --create-only --name replace_store_payment_methods_with_branch_payment_methods`
    - Review the generated SQL to confirm it drops `store_payment_methods` and creates `branch_payment_methods`
    - After user approval, apply migration with `bunx prisma migrate dev`
    - Run `bunx prisma generate` to regenerate types
  - [x] 1.6 Ensure database layer tests pass
    - Run ONLY the 3 tests written in 1.1
    - Verify migration ran successfully and model is queryable

**Acceptance Criteria:**
- StorePaymentMethod model and table are removed
- BranchPaymentMethod model exists with all specified fields, constraints, and indexes
- Branch model has the paymentMethods relation
- Prisma client types are regenerated
- The 3 tests from 1.1 pass

---

### Backend Layer

#### Task Group 2: Types, Schemas, and Data Layer
**Dependencies:** Task Group 1

- [x] 2.0 Complete backend types, validation schemas, and data functions
  - [x] 2.1 Write 4 focused tests for data layer and schema validation
    - Test that `getBranchPaymentMethodsData` returns only enabled methods for a given branchId
    - Test that `updateBranchPaymentMethodsData` upserts records correctly (creates new, updates existing)
    - Test that the update schema rejects invalid surchargeRate (negative or > 1)
    - Test that the update schema rejects invalid method values (not in OrderPaymentMethod enum)
  - [x] 2.2 Create type definitions at `features/stores/types/branch-payment-methods.types.ts`
    - `BranchPaymentMethodConfig`: `{ method: OrderPaymentMethod; isEnabled: boolean; label?: string; surchargeRate: number }`
    - `BranchPaymentMethodRow`: `{ id: string; method: OrderPaymentMethod; label: string | null; isEnabled: boolean; surchargeRate: number }`
    - `UpdateBranchPaymentMethodsInput`: `{ branchId: string; storeId: string; methods: BranchPaymentMethodConfig[] }`
    - `CreateBranchPaymentMethods`: array type for the form state: `BranchPaymentMethodConfig[]`
    - Use Prisma types as foundation where applicable, extend with Pick/Omit
  - [x] 2.3 Create validation schema at `features/stores/schemas/branch-payment-methods.schema.ts`
    - Import `OrderPaymentMethod` enum values for `oneOf` validation
    - Define `branchPaymentMethodConfigSchema`: Yup object with `method` (string, oneOf enum values, required), `isEnabled` (boolean, required), `label` (string, optional, max 50 chars, trimmed), `surchargeRate` (number, min 0, max 1, required, default 0)
    - Define `updateBranchPaymentMethodsSchema`: Yup object with `branchId` (string, required), `storeId` (string, required), `methods` (array of branchPaymentMethodConfigSchema, required)
    - Export inferred types via `yup.InferType`
  - [x] 2.4 Create data function at `features/stores/data/get-branch-payment-methods.data.ts`
    - Function `getBranchPaymentMethodsData(branchId: string)` returning `BranchPaymentMethodRow[]`
    - Query `prisma.branchPaymentMethod.findMany({ where: { branchId, isEnabled: true } })`
    - Import prisma from `@/features/core`
    - Select: id, method, label, isEnabled, surchargeRate
  - [x] 2.5 Create data function at `features/stores/data/update-branch-payment-methods.data.ts`
    - Function `updateBranchPaymentMethodsData(branchId: string, methods: BranchPaymentMethodConfig[])`
    - Use `prisma.$transaction` with an array of `prisma.branchPaymentMethod.upsert` calls
    - Each upsert keyed on `{ branchId_method: { branchId, method } }` (the @@unique compound key)
    - Create: full record with all fields; Update: set isEnabled, label, surchargeRate, updatedAt
    - Return the transaction result
  - [x] 2.6 Ensure data layer tests pass
    - Run ONLY the 4 tests written in 2.1

**Acceptance Criteria:**
- Types are defined in the types file, not inline in components
- Yup schema validates all fields correctly with proper error messages
- Data functions use prisma singleton from `@/features/core`
- Transaction used for atomic upsert of all methods
- The 4 tests from 2.1 pass

---

#### Task Group 3: Server Actions
**Dependencies:** Task Group 2

- [x] 3.0 Complete server actions for read and write paths
  - [x] 3.1 Write 4 focused tests for server actions
    - Test that `getBranchPaymentMethods` returns payment methods for an authenticated owner
    - Test that `getBranchPaymentMethods` rejects unauthenticated requests
    - Test that `updateBranchPaymentMethods` persists changes and revalidates cache
    - Test that `updateBranchPaymentMethods` rejects requests from non-owner users
  - [x] 3.2 Create get action at `features/stores/actions/get-branch-payment-methods.action.ts`
    - `"use server"` directive
    - Wrap in `actionWrapper<BranchPaymentMethodRow[]>`
    - Call `requireAuth()` for authentication
    - Call `getOwnedStoreByIdData(storeId, userId)` for ownership verification
    - Call `getBranchPaymentMethodsData(branchId)`
    - Return `{ payload: methods }` -- no message needed for read actions
    - Follow exact pattern from `get-main-branch-setup-status.action.ts`
  - [x] 3.3 Create update action at `features/stores/actions/update-branch-payment-methods.action.ts`
    - `"use server"` directive
    - Wrap in `actionWrapper`
    - Validate input with `updateBranchPaymentMethodsSchema.validate()`
    - Call `requireAuth()` then `getOwnedStoreByIdData(storeId, userId)`
    - Call `updateBranchPaymentMethodsData(branchId, methods)`
    - `revalidatePath` for the store/branch pages
    - Return `{ payload: result, message: 'success message' }` using i18n constant
  - [x] 3.4 Add action message constants
    - Add payment methods messages to the appropriate messages constants file (or create `features/stores/constants/branch-payment-methods-messages.ts`)
    - Keys: `UPDATE_SUCCESS`, `UPDATE_ERROR`
  - [x] 3.5 Ensure server action tests pass
    - Run ONLY the 4 tests written in 3.1

**Acceptance Criteria:**
- Both actions use `actionWrapper` for consistent error handling
- Both actions verify auth and store ownership before data access
- Update action validates with Yup schema before processing
- Update action revalidates Next.js cache
- Messages are in constants, not hardcoded
- The 4 tests from 3.1 pass

---

### Frontend Layer

#### Task Group 4: UI Components and Integration
**Dependencies:** Task Group 3

- [x] 4.0 Complete PaymentMethodsStep UI and all integrations
  - [x] 4.1 Write 4 focused tests for UI components
    - Test that PaymentMethodsStep renders all 6 OrderPaymentMethod values as toggleable rows
    - Test that toggling a method on reveals the label and surcharge rate inputs
    - Test that the step syncs its form data with CreateBranchContext via useFormStepSync
    - Test that the BranchSetupChecklist shows the payment methods item with correct icon and step link
  - [x] 4.2 Add `paymentMethods` field to `CreateBranchFormState` in `create-branch-form.types.ts`
    - Type: `CreateBranchPaymentMethods` (imported from `branch-payment-methods.types.ts`)
    - Default value: empty array `[]` or array of all 6 methods with `isEnabled: false`
  - [x] 4.3 Create PaymentMethodsStep component at `features/stores/components/create-branch-form/steps/payment-methods-step.tsx`
    - `"use client"` directive
    - Follow `ContactStep` pattern: `useCreateBranchContext`, `useFormStepSync`, `FormProvider` with `yupResolver`
    - Render all 6 `OrderPaymentMethod` values as rows, each with:
      - Switch component (shadcn/ui) for isEnabled toggle
      - Method default label from i18n
      - When enabled: Input for custom label (optional, max 50 chars) and Input for surcharge rate (number, displayed as %, stored as decimal 0-1)
    - Use i18n keys under `store.create.branch.steps.paymentMethods` for title, description, method labels, field labels
    - Step is always valid (all disabled is valid)
    - Props interface in `branch-payment-methods.types.ts` or `create-branch-form.types.ts`
  - [x] 4.4 Export PaymentMethodsStep from `steps/index.ts`
    - Add export to `features/stores/components/create-branch-form/steps/index.ts`
  - [x] 4.5 Add PaymentMethodsStep as step 6 in EditBranchFormContent and CreateBranchFormContent
    - Import and add `<Step>` entry in `edit-branch-form-content.tsx`
    - Import and add `<Step>` entry in `create-branch-form-content.tsx` (if applicable)
    - Wire up the update action call on step completion/form submit
  - [x] 4.6 Add i18n keys to `messages/es.json` and `messages/en.json`
    - Keys for step: `store.create.branch.steps.paymentMethods.title`, `.description`
    - Keys for each method label: `store.create.branch.steps.paymentMethods.methods.CASH`, `.CARD`, `.TRANSFER`, `.MERCADOPAGO`, `.OTHER`, `.ACCOUNT`
    - Keys for field labels: `.customLabel`, `.surchargeRate`
    - Keys for checklist: `store.branchSetup.items.paymentMethods.label`, `.description`
    - Keys for action messages: update success/error
  - [x] 4.7 Update setup checklist: add hasPaymentMethods to MainBranchSetupStatus type
    - In `features/stores/types/branch-setup.types.ts`, add `hasPaymentMethods: boolean`
  - [x] 4.8 Update `get-main-branch-setup-status.data.ts` to compute hasPaymentMethods
    - Add query: count or `some` on `BranchPaymentMethod` where `branchId` equals main branch id and `isEnabled: true`
    - Set `hasPaymentMethods = count > 0`
  - [x] 4.9 Update `BranchSetupChecklist` component
    - Add new checklist item to the `items[]` array
    - Icon: `CreditCard` from `lucide-react`
    - Label and description from i18n keys
    - Step number: 6 (links to EditBranchForm step 6)
    - Include `hasPaymentMethods` in the "all complete" condition
  - [x] 4.10 Ensure UI tests pass
    - Run ONLY the 4 tests written in 4.1

**Acceptance Criteria:**
- PaymentMethodsStep renders all 6 methods with toggle, label, and surcharge inputs
- Step integrates with CreateBranchContext and useFormStepSync
- Step appears as step 6 in both edit and create branch forms
- Setup checklist shows payment methods item with CreditCard icon
- hasPaymentMethods flag correctly computed from database
- All i18n keys added for both es.json and en.json
- Props defined in types files, never inline
- Uses shadcn/ui components (Switch, Input)
- The 4 tests from 4.1 pass

---

### POS Integration

#### Task Group 5: Dynamic Payment Methods in POS Checkout
**Dependencies:** Task Groups 3, 4

- [x] 5.0 Complete POS checkout integration with branch payment methods
  - [x] 5.1 Write 3 focused tests for POS integration
    - Test that CheckoutPaymentStep shows only enabled methods fetched from get-branch-payment-methods action
    - Test that when no BranchPaymentMethod records exist, all OrderPaymentMethod values are shown as fallback
    - Test that custom labels from BranchPaymentMethod override the default i18n labels
  - [x] 5.2 Fetch branch payment methods in POS checkout flow
    - In the POS checkout provider or parent component, call `getBranchPaymentMethods` action with the current branch's id and storeId
    - Store the result in context or pass as prop to CheckoutPaymentStep
    - If the action returns empty array (unconfigured branch), fall back to full `OrderPaymentMethod` enum as default set
  - [x] 5.3 Update CheckoutPaymentStep to use dynamic methods
    - Replace hardcoded `PAYMENT_METHODS` constant with the methods from props/context
    - Update `methodLabels` map to prefer `BranchPaymentMethod.label` when present, fall back to i18n default label
    - Ensure the select/options list only shows enabled methods
  - [x] 5.4 Remove or deprecate hardcoded PAYMENT_METHODS constant
    - Remove `PAYMENT_METHODS` from `features/sales/constants/checkout-form.ts` (or mark as deprecated with comment if other code still references it)
    - Search codebase for other references and update them
  - [x] 5.5 Ensure POS integration tests pass
    - Run ONLY the 3 tests written in 5.1

**Acceptance Criteria:**
- POS checkout only shows payment methods enabled for the current branch
- Custom labels display correctly, falling back to defaults
- Unconfigured branches show all methods as safe default
- Hardcoded PAYMENT_METHODS constant is removed
- The 3 tests from 5.1 pass

---

### Test Review

#### Task Group 6: Test Review and Gap Analysis
**Dependencies:** Task Groups 1-5

- [x] 6.0 Review existing tests and fill critical gaps only
  - [x] 6.1 Review tests from Task Groups 1-5
    - Review the 3 tests from database layer (Task 1.1)
    - Review the 4 tests from data layer (Task 2.1)
    - Review the 4 tests from server actions (Task 3.1)
    - Review the 4 tests from UI components (Task 4.1)
    - Review the 3 tests from POS integration (Task 5.1)
    - Total existing tests: approximately 18 tests
  - [x] 6.2 Analyze test coverage gaps for this feature only
    - Identify critical end-to-end workflows not yet covered
    - Focus on: full flow from toggle in PaymentMethodsStep -> action -> database -> POS display
    - Check for gaps in the checklist status computation flow
  - [x] 6.3 Write up to 8 additional strategic tests maximum
    - Focus on integration points between task groups
    - Prioritize: full create/edit branch with payment methods step, checklist reflecting correct status, POS fallback behavior
    - Do NOT write exhaustive edge case tests
  - [x] 6.4 Run all feature-specific tests
    - Run ONLY tests related to branch payment methods (from 1.1, 2.1, 3.1, 4.1, 5.1, and 6.3)
    - Expected total: approximately 26 tests maximum
    - Do NOT run the entire application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 26 tests total)
- Critical user workflows are covered end-to-end
- No more than 8 additional tests added
- Testing focused exclusively on branch payment methods feature

---

## Execution Order

Recommended implementation sequence:

1. **Task Group 1** - Prisma Schema Migration (database foundation)
2. **Task Group 2** - Types, Schemas, and Data Layer (backend foundation)
3. **Task Group 3** - Server Actions (backend API layer)
4. **Task Group 4** - UI Components and Integration (frontend + checklist)
5. **Task Group 5** - POS Integration (consuming feature)
6. **Task Group 6** - Test Review and Gap Analysis (final validation)

## Key Files Reference

| File | Purpose |
|------|---------|
| `prisma/schema.prisma` | Model definition, migration source |
| `features/stores/types/branch-payment-methods.types.ts` | All type definitions |
| `features/stores/schemas/branch-payment-methods.schema.ts` | Yup validation schemas |
| `features/stores/data/get-branch-payment-methods.data.ts` | Read data function |
| `features/stores/data/update-branch-payment-methods.data.ts` | Write data function |
| `features/stores/actions/get-branch-payment-methods.action.ts` | Read server action |
| `features/stores/actions/update-branch-payment-methods.action.ts` | Write server action |
| `features/stores/components/create-branch-form/steps/payment-methods-step.tsx` | Step component |
| `features/stores/components/branch-setup-checklist.tsx` | Checklist update |
| `features/stores/types/branch-setup.types.ts` | hasPaymentMethods flag |
| `features/stores/data/get-main-branch-setup-status.data.ts` | Setup status query |
| `features/sales/components/checkout-form/steps/checkout-payment-step.tsx` | POS integration |
| `features/sales/constants/checkout-form.ts` | Hardcoded constant to remove |
| `messages/es.json` | Spanish i18n keys |
| `messages/en.json` | English i18n keys |
