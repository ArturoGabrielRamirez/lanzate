# Task Breakdown: Payment Methods Alias & Collection Data

## Overview
Total Tasks: 11 Task Groups, ~70 sub-tasks

Extend `BranchPaymentMethod` with optional collection data fields (alias, CBU, bank, account holder, CUIT, MP alias, payment link, internal note) and surface them in the configuration UI, the POS checkout, and the order detail. Build on top of the existing `2026-04-06-branch-payment-methods` feature without breaking any existing flow.

## Task List

### Database Layer

#### Task Group 1: Prisma Schema Migration
**Dependencies:** None

- [x] 1.0 Add collection data columns to `branch_payment_methods`
  - [x] 1.1 Write 3 focused tests for the extended `BranchPaymentMethod` model
    - File: `__tests__/features/stores/models/branch-payment-method-collection-data.test.ts`
    - Test 1: a `BranchPaymentMethod` can be created with all new optional fields populated and they round-trip correctly
    - Test 2: a `BranchPaymentMethod` can be created without any of the new fields (all `null`)
    - Test 3: the `@@unique([branchId, method, customKey])` constraint still rejects duplicates
  - [x] 1.2 Edit `prisma/schema.prisma` — `BranchPaymentMethod` model
    - Added 8 new optional fields after `showInStorefront`
  - [x] 1.3 Migration applied and Prisma client regenerated
    - Migration: `20260509210424_add_collection_data_to_branch_payment_methods`
  - [x] 1.4 Database layer tests pass (3 tests)

**Acceptance Criteria:** ✅ All met

---

### Backend Types & Validation

#### Task Group 2: TypeScript Types and Yup Schema
**Dependencies:** Task Group 1

- [x] 2.0 Extend types and validation for the new collection data fields
  - [x] 2.1 Write 4 focused tests for types + schema
    - File: `__tests__/features/stores/schemas/branch-payment-methods.schema.test.ts`
  - [x] 2.2 Extend `features/stores/types/branch-payment-methods.types.ts`
    - Added 8 new fields to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow`
    - Added `PaymentCollectionDataFieldsProps`, `AdvancedSectionProps`, `MissingConfigBadgeProps`, `AliasPillProps`
  - [x] 2.3 Extend `features/stores/constants/branch-payment-methods.constants.ts`
    - Added 8 new validation keys to `PAYMENT_METHOD_VALIDATION_KEYS`
  - [x] 2.4 Extend `features/stores/schemas/branch-payment-methods.schema.ts`
    - Added 8 optional max-length Yup fields
  - [x] 2.5 Update `features/stores/utils/branch-payment-methods.utils.ts`
    - Defaulted new fields in `buildInitialState` and `newCustomMethod`
    - Added `isMissingRequired` util
  - [x] 2.6 Types and schema tests pass (4 tests)

**Acceptance Criteria:** ✅ All met

---

### Backend Data Layer

#### Task Group 3: Read & Write Data Functions
**Dependencies:** Task Group 2

- [x] 3.0 Persist and read the new fields through the data layer
  - [x] 3.1 Write 3 focused tests for the data layer
    - File: `__tests__/features/stores/branch-payment-methods-collection-data.data.test.ts`
  - [x] 3.2 Update `features/stores/data/get-branch-payment-methods.data.ts`
  - [x] 3.3 `get-all-branch-payment-methods.data.ts` uses `get-branch-payment-methods.data.ts` directly via action — covered
  - [x] 3.4 Update `features/stores/data/get-main-branch-payment-methods.data.ts`
  - [x] 3.5 Update `features/stores/data/get-branches-with-payment-methods.data.ts`
  - [x] 3.6 Update `features/stores/data/update-branch-payment-methods.data.ts`
  - [x] 3.7 Data layer tests pass (3 tests)

**Acceptance Criteria:** ✅ All met

---

### Backend Server Actions

#### Task Group 4: Action Layer Threading
**Dependencies:** Task Group 3

- [x] 4.0 Thread the new fields through actions, including the POS-facing payload
  - [x] 4.1 Write 3 focused tests for the action layer
    - File: `__tests__/features/stores/branch-payment-methods-collection-data.action.test.ts`
  - [x] 4.2 Verified `update-branch-payment-methods.action.ts` — fields flow automatically via schema
  - [x] 4.3 Verified action files return `BranchPaymentMethodRow[]` with new fields
  - [x] 4.4 Created `features/sales/utils/to-pos-payment-methods.ts` — strips `internalNote`
    - Added `PosPaymentMethodRow` and `PaymentCollectionCardProps` to `checkout-form.types.ts`
  - [x] 4.5 Action layer tests pass (3 tests)

**Acceptance Criteria:** ✅ All met

---

### Frontend — Configuration Form

#### Task Group 5: Method Detail Panel (Datos de cobro + Avanzado)
**Dependencies:** Task Group 4

- [ ] 5.0 Restructure the per-method config panel inside `payment-methods-step.tsx`
  - [ ] 5.1 Write 3 focused tests for the config panel UI
  - [ ] 5.2 Create `features/stores/components/create-branch-form/payment-collection-data-fields.tsx`
  - [ ] 5.3 Create `features/stores/components/create-branch-form/advanced-payment-section.tsx`
  - [ ] 5.4 Refactor `features/stores/components/create-branch-form/steps/payment-methods-step.tsx`
  - [ ] 5.5 Ensure config panel tests pass

---

### Frontend — List Summary Cues

#### Task Group 6: Alias Pill and "Falta configurar" Warning
**Dependencies:** Task Group 5

- [ ] 6.0 Add inline alias pill and warning badge on enabled rows / settings card
  - [ ] 6.1 Write 3 focused tests for the summary cues
  - [ ] 6.2 Add `features/stores/components/missing-config-badge.tsx`
  - [ ] 6.3 Add `features/stores/components/alias-pill.tsx`
  - [ ] 6.4 Wire cues into `payment-methods-step.tsx` row header
  - [ ] 6.5 Update `features/stores/components/payment-method-badge.tsx`
  - [ ] 6.6 Update `features/stores/components/branch-payment-card.tsx`
  - [ ] 6.7 Ensure summary cue tests pass

---

### Frontend — POS Checkout Inline Card

#### Task Group 7: Inline Collection Data Card in Checkout
**Dependencies:** Task Group 4 (POS-safe payload)

- [ ] 7.0 Render an inline collapsible card with copy buttons in the POS checkout
  - [ ] 7.1 Write 3 focused tests for the POS card
  - [ ] 7.2 Add prop types to `features/sales/types/checkout-form.types.ts`
  - [ ] 7.3 Create `features/sales/components/checkout-form/payment-collection-card.tsx`
  - [ ] 7.4 Update `features/sales/components/checkout-form/steps/checkout-payment-step.tsx`
  - [ ] 7.5 Ensure POS card tests pass

---

### Frontend — Order Detail (Reference + Snapshot)

#### Task Group 8: Snapshot in Order Creation + Display in Order Detail
**Dependencies:** Task Group 4

- [ ] 8.0 Snapshot collection data on order creation and surface it in order detail
  - [ ] 8.1 Write 3 focused tests for the snapshot + reference flow
  - [ ] 8.2 Update `features/sales/actions/create-pos-order.action.ts`
  - [ ] 8.3 Update `features/sales/types/order-management.types.ts`
  - [ ] 8.4 Update `features/sales/schemas/order-management.schema.ts`
  - [ ] 8.5 Update `features/sales/actions/add-order-payment.action.ts`
  - [ ] 8.6 Update `features/sales/components/order-detail/add-payment-dialog.tsx`
  - [ ] 8.7 Update `features/sales/components/order-detail/payment-card-row.tsx`
  - [ ] 8.8 Ensure order-detail tests pass

---

### Frontend — Wizard Tip

#### Task Group 9: Info Tip in Wizard Step 6
**Dependencies:** Task Group 5

- [ ] 9.0 Add a muted info block below the methods grid in step 6
  - [ ] 9.1 Edit `features/stores/components/create-branch-form/steps/payment-methods-step.tsx`
  - [ ] 9.2 No tests for this task

---

### i18n

#### Task Group 10: Add All New Translation Keys
**Dependencies:** Task Groups 5, 6, 7, 8, 9

- [ ] 10.0 Add new translation keys to both `messages/es.json` and `messages/en.json`
  - [ ] 10.1 Validation keys
  - [ ] 10.2 Configuration UI keys
  - [ ] 10.3 POS checkout keys
  - [ ] 10.4 Order detail keys
  - [ ] 10.5 Verify parity in both files

---

### Testing

#### Task Group 11: Test Review and Gap Analysis
**Dependencies:** Task Groups 1-10

- [ ] 11.0 Review existing tests and fill critical gaps only
  - [ ] 11.1 Review tests from earlier groups
  - [ ] 11.2 Analyze coverage gaps
  - [ ] 11.3 Write up to 8 additional strategic tests
  - [ ] 11.4 Run feature-specific tests only

---

## Execution Order

1. **Task Group 1** ✅ — Prisma migration applied
2. **Task Group 2** ✅ — Types + Yup schema + utils defaults
3. **Task Group 3** ✅ — Data layer (read + write)
4. **Task Group 4** ✅ — Server actions + POS-safe payload mapper
5. **Task Group 5** — Configuration form (Datos de cobro + Avanzado)
6. **Task Group 6** — List summary cues (alias pill + warning badge)
7. **Task Group 7** — POS checkout inline card
8. **Task Group 8** — Order detail snapshot + reference field
9. **Task Group 9** — Wizard tip
10. **Task Group 10** — i18n keys
11. **Task Group 11** — Test review and gap analysis
