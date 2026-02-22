# Task Breakdown: Multi-Branch Support & Store Refactor

## Overview
Total Tasks: 32

## Task List

### Database Layer

#### Task Group 1: Data Models and Migrations
**Dependencies:** None

- [ ] 1.0 Complete database layer
  - [ ] 1.1 Write 3 focused tests in `__tests__/features/stores/models/branch.test.ts`
  - [x] 1.2 Update `Branch` model in `schema.prisma`:
    - Add `phone String?`, `email String?`, `address String?`, `openingHours Json?`, `isMain Boolean @default(false)`
  - [x] 1.3 Add `@unique([storeId, isMain])` filter to ensure one main branch (handled in DB if possible or service)
  - [x] 1.4 Generate migration: `npx prisma migrate dev --name add_branch_details`
  - [ ] 1.5 Ensure database tests pass: `bun test branch.test.ts`

**Acceptance Criteria:**
- `Branch` table has all new localized fields.
- One main branch per store is enforceable.

### Feature: Stores (Management Flow)

#### Task Group 2: Data & Service Patterns
**Dependencies:** Task Group 1

- [ ] 2.0 Complete Store & Branch backend logic
  - [ ] 2.1 Write 5 tests in `__tests__/features/stores/services/branch-store.service.test.ts`
  - [x] 2.2 Create `features/stores/data/create-branch.data.ts`
  - [x] 2.3 Create `features/stores/data/get-store-branches.data.ts`
  - [x] 2.4 Create `features/stores/data/update-branch.data.ts`
  - [ ] 2.5 Implement `features/stores/services/create-branch.service.ts`
    - Logic: Set `isMain` based on input; verify only one main exists.
  - [ ] 2.6 Refactor `features/stores/services/create-store.service.ts`
    - Call `createBranchData` with `isMain: true` using initial store data.
  - [ ] 2.7 Create `features/stores/actions/create-branch.action.ts`
  - [ ] 2.8 Update `features/stores/actions/create-store.action.ts` for multi-step data.

**Acceptance Criteria:**
- Backend supports atomic creation of stores with main branches.
- CRUD operations for secondary branches functional.

### UI Layer: Management Forms (Branch)

#### Task Group 3: Multi-step Branch Form
**Dependencies:** Task Group 2

- [ ] 3.0 Complete Branch Creation UI
  - [ ] 3.1 Create `features/stores/types/branch.ts` (Form types and API inputs)
  - [ ] 3.2 Create `features/stores/schemas/branch.schema.ts` (Yup validation)
  - [ ] 3.3 Create `features/stores/components/create-branch-form/create-branch-provider.tsx`
  - [ ] 3.4 Create `features/stores/components/create-branch-form/create-branch-dialog.tsx`
  - [ ] 3.5 Create step components in `features/stores/components/create-branch-form/steps/`:
    - `basic-info-step.tsx`
    - `contact-step.tsx`
    - `address-step.tsx` (with map marker placeholder)
    - `inventory-step.tsx` (initial stock assignment)
  - [ ] 3.6 Create entry point: `features/stores/components/create-branch-form/create-branch-form.tsx`

**Acceptance Criteria:**
- Dynamic multi-step form for branches with real-time validation.

### UI Layer: Management Forms (Store Refactor)

#### Task Group 4: Multi-step Store Refactor
**Dependencies:** Task Group 2

- [ ] 4.0 Refactor Store Creation UI
  - [ ] 4.1 Update `features/stores/schemas/store-create.schema.ts` for steps
  - [ ] 4.2 Create `features/stores/components/create-store-form/create-store-provider.tsx`
  - [ ] 4.3 Create `features/stores/components/create-store-form/create-store-dialog.tsx`
  - [ ] 4.4 Create step components in `features/stores/components/create-store-form/steps/`:
    - `store-basic-info.tsx`
    - `store-contact-info.tsx`
    - `store-initial-settings.tsx`
  - [ ] 4.5 Refactor `features/stores/components/create-store-form.tsx` to entry component

**Acceptance Criteria:**
- Store creation matches the modern `Stepper` UX.

### Feature: Products & Inventory

#### Task Group 5: Inventory Transfer
**Dependencies:** Task Group 2

- [ ] 5.0 Complete Stock Movement
  - [ ] 5.1 Implement `features/products/data/transfer-inventory.data.ts` (Transaction)
  - [ ] 5.2 Implement `features/products/services/transfer-inventory.service.ts`
  - [ ] 5.3 Implement `features/products/actions/transfer-inventory.action.ts`
  - [ ] 5.4 Create `features/products/components/inventory/transfer-dialog.tsx`

**Acceptance Criteria:**
- Stock correctly balances after transit between branches.

### Feature: Storefront

#### Task Group 6: Branch Routing & Selector
**Dependencies:** Task Group 1, Task Group 5

- [ ] 6.0 Complete Public Selection UI
  - [ ] 6.1 Create `features/storefront/components/branch-selector/branch-selector.tsx`
  - [ ] 6.2 Create `features/storefront/components/branch-selector/branch-availability-card.tsx`
  - [ ] 6.3 Update Checkout logic for branch-specific item deduction

**Acceptance Criteria:**
- Customer can choose branch; order is logged to the specific branch.

## Execution Order

1. Database Schema & Migration (Group 1)
2. Core Services & Data Layers (Group 2)
3. Inventory Transfer Logic (Group 5)
4. Store Creation Refactor (Group 4)
5. Branch Creation Multi-step Form (Group 3)
6. Storefront Components (Group 6)
