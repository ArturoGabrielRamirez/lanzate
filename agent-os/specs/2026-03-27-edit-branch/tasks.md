# Task Breakdown: Edit Branch

## Overview
Total Tasks: 6 Task Groups, 32 sub-tasks

This feature adds the ability for store owners to edit an existing branch via a multi-step dialog. It follows the exact same EditToCreateBridge pattern used by the Edit Product feature, reusing all 4 existing create-branch step components without modification.

## Task List

### Data & Service Layer

#### Task Group 1: Data Access, Service, and Actions
**Dependencies:** None

- [x] 1.0 Complete data, service, and action layers for edit branch
  - [x] 1.1 Write 4 focused tests for the update flow
    - Test that `getBranchForEditData` returns branch fields when found and null when not found
    - Test that `updateBranchService` throws when ownership check fails
    - Test that `updateBranchAction` returns formatted success after valid update
    - Test that `getBranchForEditAction` returns branch data for an owned store
    - Mock Prisma, `getOwnedStoreByIdData`, and `updateBranchData` in all tests
  - [x] 1.2 Create `features/stores/data/get-branch-for-edit.data.ts`
    - Export `getBranchForEditData(branchId: string)`
    - Use `prisma.branch.findUnique` selecting all editable fields (name, phone, email, address, openingHours, isMain, storeId)
    - Return `Branch | null`
    - Follow existing data layer pattern (pure Prisma query, no business logic)
  - [x] 1.3 Create `features/stores/services/update-branch.service.ts`
    - Export `updateBranchService(branchId, storeId, input, userId)`
    - Call `getOwnedStoreByIdData(storeId, userId)` for ownership verification
    - Throw with `STORE_ERROR_MESSAGES.NOT_FOUND` if ownership check fails
    - Call existing `updateBranchData(branchId, input)` on success
    - Always functions, never classes
  - [x] 1.4 Create `features/stores/actions/get-branch-for-edit.action.ts`
    - Export `getBranchForEditAction(branchId, storeId)`
    - Wrap in `actionWrapper`, call `requireAuth`
    - Verify ownership via `getOwnedStoreByIdData(storeId, userId)`
    - Call `getBranchForEditData(branchId)` and return `formatSuccess` with branch payload
    - Use `@/` alias for all imports
  - [x] 1.5 Create `features/stores/actions/update-branch.action.ts`
    - Export `updateBranchAction(branchId, storeId, input)`
    - Wrap in `actionWrapper`, call `requireAuth`
    - Validate input with `createBranchSchema().partial()` (Yup schema)
    - Call `updateBranchService(branchId, storeId, validatedInput, userId)`
    - Call `fireLog` with `ACTIVITY_ACTIONS.BRANCH_UPDATED` and `ENTITY_TYPES.BRANCH`
    - Call `revalidatePath` for branch list and branch detail pages
    - Return `formatSuccess` with `BRANCH_SUCCESS_MESSAGES.UPDATED`
  - [x] 1.6 Ensure data/service/action tests pass
    - Run ONLY the 4 tests written in 1.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 4 tests written in 1.1 pass
- `getBranchForEditData` fetches branch by ID with all editable fields
- `updateBranchService` enforces ownership before updating
- Both actions use `actionWrapper`, `requireAuth`, and return `ActionResponse<T>`
- `updateBranchAction` logs activity and revalidates cache after mutation

---

### Types & Utilities

#### Task Group 2: Types, Constants, i18n, and Mapping Utils
**Dependencies:** Task Group 1

- [x] 2.0 Complete types, constants, i18n keys, and utility mappers
  - [x] 2.1 Write 3 focused tests for mapping utilities
    - Test that `mapBranchToFormState` correctly maps a full BranchForEdit record to CreateBranchFormState
    - Test that `mapBranchToFormState` falls back to default schedule when openingHours is null
    - Test that `mapBranchFormStateToUpdateInput` flattens nested form state into flat UpdateBranchDataInput
  - [x] 2.2 Create `features/stores/types/edit-branch-form.types.ts`
    - Export `EditBranchFormProps`: `{ branchId: string; storeId: string; trigger: ReactNode }`
    - Export `EditBranchFormContentProps`: `{ branchId: string; storeId: string }`
    - Export `EditFormState`: `{ isOpen: boolean; isLoading: boolean; initialValues?: CreateBranchFormState }`
    - Export `BranchForEdit`: Branch type from Prisma covering all editable fields
    - All types in `features/stores/types/`, never co-located in component files
  - [x] 2.3 Add constants to `features/stores/constants/messages.ts`
    - Add `UPDATED: 'success.branch.updated'` to `BRANCH_SUCCESS_MESSAGES`
    - Add `NOT_FOUND: 'errors.branch.notFound'` to `BRANCH_ERROR_MESSAGES`
    - Add `UPDATE_FAILED: 'errors.branch.updateFailed'` to `BRANCH_ERROR_MESSAGES`
  - [x] 2.4 Add i18n keys to `messages/es.json` and `messages/en.json`
    - `stores.branch.edit.dialog.title.{1-4}` and `stores.branch.edit.dialog.subtitle.{1-4}` (step titles)
    - `stores.branch.edit.actions.submit`, `cancel`, `updating`, `back`, `next`
    - `stores.branch.edit.validation.incompleteBasicInfo` and per-step validation messages
    - `success.branch.updated`, `errors.branch.updateFailed`, `errors.branch.notFound`
  - [x] 2.5 Create `features/stores/utils/map-branch-to-form-state.ts`
    - Export `mapBranchToFormState(branch: BranchForEdit): CreateBranchFormState`
    - Map flat branch fields into nested form structure: basicInfo, contact, address, openingHours
    - Fall back to `CREATE_BRANCH_INITIAL_VALUES` for null/undefined openingHours
    - Import types via `@/` alias
  - [x] 2.6 Create `features/stores/utils/map-branch-form-state-to-update-input.ts`
    - Export `mapBranchFormStateToUpdateInput(values: CreateBranchFormState): UpdateBranchDataInput`
    - Flatten nested form structure back into flat database input shape
  - [x] 2.7 Ensure utility tests pass
    - Run ONLY the 3 tests written in 2.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 3 tests written in 2.1 pass
- All types defined in `features/stores/types/` directory
- i18n keys present in both `es.json` and `en.json`
- Mapping functions correctly convert between branch record, form state, and update input shapes
- Constants follow existing pattern in `messages.ts`

---

### UI Components -- Provider & Bridge

#### Task Group 3: Edit Branch Provider and Context Bridge
**Dependencies:** Task Group 2

- [x] 3.0 Complete provider, bridge, and dialog header components
  - [x] 3.1 Write 2 focused tests for the provider/bridge layer
    - Test that `EditBranchProvider` provides form state to children
    - Test that `EditToCreateBridge` re-publishes edit context value under `CreateBranchContext` so existing step components can consume it
  - [x] 3.2 Create `features/stores/components/edit-branch-form/edit-branch-provider.tsx`
    - Use `createMultiStepFormProvider<CreateBranchFormState>` with `displayName: "EditBranch"`, `initialValues: CREATE_BRANCH_INITIAL_VALUES`, `totalSteps: CREATE_BRANCH_TOTAL_STEPS`
    - Export `EditBranchProvider`, `useEditBranchContext`, `EditBranchContext`
    - Export `EditToCreateBridge` component that reads edit context and provides it under `CreateBranchContext`
    - Use shadcn/ui conventions; always functions, never classes
  - [x] 3.3 Create `features/stores/components/edit-branch-form/edit-branch-dialog-header.tsx`
    - Show step-specific title and subtitle from i18n keys
    - Read current step from `useCreateBranchContext` (available via bridge)
    - Use `useTranslations` for i18n access
  - [x] 3.4 Ensure provider/bridge tests pass
    - Run ONLY the 2 tests written in 3.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2 tests written in 3.1 pass
- `EditToCreateBridge` allows all 4 existing create-branch step components to work without modification
- Dialog header displays correct step title/subtitle from i18n

---

### UI Components -- Form Entry & Content

#### Task Group 4: Edit Branch Form Entry and Form Content
**Dependencies:** Task Group 3

- [x] 4.0 Complete form entry component and form content with submit logic
  - [x] 4.1 Write 3 focused tests for form entry and content
    - Test that `EditBranchForm` shows skeleton while loading and renders content after data loads
    - Test that `EditBranchFormContent` calls `updateBranchAction` on submit and shows success toast
    - Test that `EditBranchFormContent` navigates to first invalid step when validation fails
  - [x] 4.2 Create `features/stores/components/edit-branch-form/edit-branch-form-content.tsx`
    - Collect form values via `useCreateBranchContext` (from bridge)
    - On submit: call `mapBranchFormStateToUpdateInput`, then `updateBranchAction(branchId, storeId, input)`
    - On success: `toast.success` + `closeDialog()` + `reset()`
    - On error: `toast.error` + `translateMessageKey`
    - Render `DialogContent` with the 4-step stepper reusing existing step components (BasicInfoStep, ContactStep, AddressStep, InventoryStep)
    - Render `EditBranchDialogHeader` for step titles
    - Validate all steps before submit; navigate to first invalid step with toast on failure
    - Components call actions only, never services/data directly
  - [x] 4.3 Create `features/stores/components/edit-branch-form/edit-branch-form.tsx`
    - Use `useState<EditFormState>` for dialog state management
    - `handleOpen`: set `isOpen + isLoading` to true
    - `useEffect`: fetch data via `getBranchForEditAction` on open, map with `mapBranchToFormState` on success
    - Render `<Dialog responsive="drawer-mobile">` with `DialogTrigger` wrapping the passed trigger prop
    - Show `EditBranchLoadingContent` skeleton while loading (4-step skeleton, not 5 like product)
    - When ready: render `EditBranchProvider` > `EditToCreateBridge` > `EditBranchFormContent`
    - Include `EditFormSync` inner component for syncing provider dialog state (same ref pattern as edit product)
    - Import types from `@/features/stores/types/edit-branch-form.types`
  - [x] 4.4 Create `features/stores/components/edit-branch-form/index.ts`
    - Barrel export `EditBranchForm` as the public API
  - [x] 4.5 Ensure form component tests pass
    - Run ONLY the 3 tests written in 4.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 3 tests written in 4.1 pass
- Fetch-on-open pattern works: skeleton shown while loading, form content rendered after data loads
- Submit flow calls action, shows toast, closes dialog, and resets form
- All 4 existing create-branch step components render correctly via the bridge
- Step validation prevents submit and navigates to first invalid step

---

### Trigger Integration

#### Task Group 5: Wire Edit Branch into Existing Views
**Dependencies:** Task Group 4

- [ ] 5.0 Integrate EditBranchForm triggers into branch card and detail views
  - [ ] 5.1 Update `features/stores/components/branch-card-row.tsx`
    - Replace the disabled Edit `DropDrawerItem` (mobile) with one that renders inside `EditBranchForm` trigger
    - Replace the disabled Edit `Button` (desktop) with an enabled button wrapped by `EditBranchForm`
    - Remove `disabled` prop and `title={tNav('comingSoon')}` from both edit triggers
    - Pass `branchId`, `storeId`, and the button/item as `trigger` prop to `EditBranchForm`
  - [ ] 5.2 Update `features/stores/components/branch-detail-header.tsx`
    - Add an Edit button in the header action area (next to the existing "go to store" link)
    - Wrap with `EditBranchForm` passing `branchId`, `storeId`, and the button as trigger
    - Handle the server/client component boundary correctly: use a client component island for the edit trigger since `branch-detail-header.tsx` is an async server component
  - [ ] 5.3 Manually verify trigger integration
    - Confirm Edit button appears enabled in branch card row (both mobile and desktop views)
    - Confirm Edit button appears in branch detail header
    - Confirm clicking opens the edit dialog with pre-filled branch data

**Acceptance Criteria:**
- Edit buttons are enabled and visible in both `branch-card-row` and `branch-detail-header`
- Clicking Edit opens the dialog with the branch's current data pre-filled
- Server/client component boundary is handled correctly in `branch-detail-header`
- No regressions in existing branch card or detail views

---

### Testing

#### Task Group 6: Test Review and Gap Analysis
**Dependencies:** Task Groups 1-5

- [ ] 6.0 Review existing tests and fill critical gaps only
  - [ ] 6.1 Review tests from Task Groups 1-5
    - Review the 4 tests from Task Group 1 (data/service/action)
    - Review the 3 tests from Task Group 2 (mapping utilities)
    - Review the 2 tests from Task Group 3 (provider/bridge)
    - Review the 3 tests from Task Group 4 (form entry/content)
    - Total existing tests: 12 tests
  - [ ] 6.2 Analyze test coverage gaps for edit-branch feature only
    - Identify critical user workflows that lack coverage
    - Focus ONLY on gaps related to this spec's feature requirements
    - Prioritize end-to-end workflows (open dialog > load data > edit > submit > success) over unit gaps
    - Do NOT assess entire application test coverage
  - [ ] 6.3 Write up to 8 additional strategic tests maximum
    - Fill identified critical gaps (e.g., error handling in submit flow, dialog close/reset behavior, i18n key resolution)
    - Focus on integration points between layers
    - Do NOT write comprehensive coverage for all scenarios
    - Skip edge cases unless business-critical
  - [ ] 6.4 Run feature-specific tests only
    - Run ONLY tests related to edit-branch feature (tests from 1.1, 2.1, 3.1, 4.1, and 6.3)
    - Expected total: approximately 12-20 tests maximum
    - Do NOT run the entire application test suite
    - Verify all critical workflows pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 12-20 tests total)
- Critical user workflows for edit branch are covered
- No more than 8 additional tests added beyond the 12 from development groups
- Testing focused exclusively on edit-branch feature requirements

---

## Execution Order

Recommended implementation sequence:

1. **Task Group 1** -- Data, Service, and Actions (backend foundation)
2. **Task Group 2** -- Types, Constants, i18n, and Mapping Utils (shared contracts)
3. **Task Group 3** -- Provider and Context Bridge (component infrastructure)
4. **Task Group 4** -- Form Entry and Form Content (main UI)
5. **Task Group 5** -- Trigger Integration (wire into existing views)
6. **Task Group 6** -- Test Review and Gap Analysis (final validation)

## Reference Files

The following existing files serve as the primary reference patterns:

- **Edit Product pattern:** `features/products/components/edit-form/` (complete reference for architecture)
- **Create Branch form:** `features/stores/components/create-branch-form/` (step components reused via bridge)
- **Existing update data:** `features/stores/data/update-branch.data.ts` (already has `updateBranchData`)
- **Ownership check:** `features/stores/data/get-owned-store-by-id.data.ts` (standard ownership verification)
- **Activity logging:** `features/global/utils/fire-log.ts` (fire-and-forget logger)
- **Constants:** `features/stores/constants/messages.ts` (add new message keys here)
- **Types directory:** `features/stores/types/` (all new types go here)
