# Specification: Edit Branch

## Goal
Allow store owners to edit an existing branch's details (name, contact, address, opening hours) through a multi-step dialog that reuses the existing create-branch step components, following the exact same architectural pattern as the Edit Product feature.

## User Stories
- As a store owner, I want to edit my branch's information so that customers see accurate details like address, phone, email, and hours.
- As a store owner, I want the edit experience to feel familiar and consistent with the create flow so I do not have to learn a new interface.

## Specific Requirements

**Data layer: getBranchForEditData**
- New file `features/stores/data/get-branch-for-edit.data.ts`
- Uses `prisma.branch.findUnique` to fetch a branch by ID, selecting all editable fields (name, phone, email, address, openingHours, isMain, storeId)
- Returns the full branch record or null if not found

**Service layer: updateBranchService**
- New file `features/stores/services/update-branch.service.ts`
- Accepts branchId, storeId, UpdateBranchDataInput, and userId
- Verifies store ownership via `getOwnedStoreByIdData(storeId, userId)` before allowing the update
- Calls the existing `updateBranchData(branchId, input)` from the data layer
- Throws with `STORE_ERROR_MESSAGES.NOT_FOUND` if ownership check fails

**Action layer: getBranchForEditAction**
- New file `features/stores/actions/get-branch-for-edit.action.ts`
- Wrapped in `actionWrapper`, calls `requireAuth`, verifies the branch belongs to the store via ownership check, then calls `getBranchForEditData`
- Returns `formatSuccess` with the branch payload or throws appropriate error

**Action layer: updateBranchAction**
- New file `features/stores/actions/update-branch.action.ts`
- Wrapped in `actionWrapper`, calls `requireAuth`
- Validates input using `createBranchSchema()` with yup `.partial()` so all fields are optional
- Calls `updateBranchService` to persist changes
- Calls `fireLog` with `ACTIVITY_ACTIONS.BRANCH_UPDATED` and `ENTITY_TYPES.BRANCH` (both already exist in constants)
- Calls `revalidatePath` for branch list and branch detail pages
- Returns `formatSuccess` with `BRANCH_SUCCESS_MESSAGES.UPDATED`

**Types: edit-branch-form.types.ts**
- New file `features/stores/types/edit-branch-form.types.ts`
- `EditBranchFormProps`: { branchId: string; storeId: string; trigger: ReactNode }
- `EditBranchFormContentProps`: { branchId: string; storeId: string }
- `EditFormState`: { isOpen: boolean; isLoading: boolean; initialValues?: CreateBranchFormState }
- `BranchForEdit`: Branch type from Prisma (all editable fields)

**Utility: mapBranchToFormState**
- New file `features/stores/utils/map-branch-to-form-state.ts`
- Converts a `BranchForEdit` database record into a `CreateBranchFormState` object
- Maps flat branch fields into the nested form structure: basicInfo (name, isMain), contact (phone, email), address (address), openingHours (parsed from JSON)
- Handles null/undefined openingHours by falling back to default empty schedule values from `CREATE_BRANCH_INITIAL_VALUES`

**Utility: mapBranchFormStateToUpdateInput**
- New file `features/stores/utils/map-branch-form-state-to-update-input.ts`
- Converts `CreateBranchFormState` back into `UpdateBranchDataInput` for the data layer
- Flattens the nested form structure into the flat database input shape

**Constants updates**
- Add `UPDATED: 'success.branch.updated'` to `BRANCH_SUCCESS_MESSAGES` in `features/stores/constants/messages.ts`
- Add `NOT_FOUND: 'errors.branch.notFound'` and `UPDATE_FAILED: 'errors.branch.updateFailed'` to `BRANCH_ERROR_MESSAGES`
- Add corresponding i18n keys in `messages/es.json` and `messages/en.json`

**Component: EditBranchForm (entry point)**
- New file `features/stores/components/edit-branch-form/edit-branch-form.tsx`
- Follows the exact pattern of `EditProductForm`: `useState<EditFormState>`, `handleOpen` sets isOpen+isLoading, `useEffect` fetches data via `getBranchForEditAction`, on success maps with `mapBranchToFormState`
- Renders `<Dialog responsive="drawer-mobile">` with `DialogTrigger` wrapping the passed trigger prop
- Shows `EditBranchLoadingContent` skeleton while loading, then `EditBranchProvider` + `EditToCreateBridge` + `EditBranchFormContent` when ready
- Includes `EditFormSync` inner component to sync provider dialog state with outer state (same ref pattern as edit product)
- Includes `EditBranchLoadingContent` skeleton component matching the branch form layout (4 steps instead of 5, adjust skeleton accordingly)

**Component: EditBranchProvider**
- New file `features/stores/components/edit-branch-form/edit-branch-provider.tsx`
- Uses `createMultiStepFormProvider<CreateBranchFormState>` with `displayName: "EditBranch"`, `initialValues: CREATE_BRANCH_INITIAL_VALUES`, `totalSteps: CREATE_BRANCH_TOTAL_STEPS`
- Exports `EditBranchProvider`, `useEditBranchContext`, `EditBranchContext`
- Exports `EditToCreateBridge` component that re-publishes edit context value under `CreateBranchContext` so all 4 existing step components (BasicInfoStep, ContactStep, AddressStep, InventoryStep) work without modification

**Component: EditBranchFormContent**
- New file `features/stores/components/edit-branch-form/edit-branch-form-content.tsx`
- Owns the submit logic: collects form values via `useCreateBranchContext`, calls `mapBranchFormStateToUpdateInput`, then `updateBranchAction(branchId, storeId, input)`
- On success: `toast.success` + `closeDialog()` + `reset()`; on error: `toast.error` + `translateMessageKey`
- Renders `DialogContent` with the 4-step navigation reusing existing step components and `EditBranchDialogHeader`
- Validates all steps before submit, navigating to the first invalid step with a toast message

**Component: EditBranchDialogHeader**
- New file `features/stores/components/edit-branch-form/edit-branch-dialog-header.tsx`
- Shows step-specific title and subtitle from i18n keys (`stores.branch.edit.dialog.title.{step}`, `stores.branch.edit.dialog.subtitle.{step}`)

**Component: barrel export**
- New file `features/stores/components/edit-branch-form/index.ts`
- Exports `EditBranchForm` as the public API of this folder

**Trigger: branch-card-row.tsx**
- Replace the disabled Edit `DropDrawerItem` (mobile) with one that renders inside `EditBranchForm` trigger pattern
- Replace the disabled Edit `Button` (desktop, line ~226-233) with an enabled button wrapped by `EditBranchForm`
- Remove `disabled` prop and `title={tNav('comingSoon')}` from both edit triggers

**Trigger: branch-detail-header.tsx**
- Add an Edit button in the header action area (next to the "go to store" link)
- Wrap it with `EditBranchForm` passing branchId, storeId, and the button as trigger
- This component is a server component (`async function`), so the `EditBranchForm` wrapper (client component) must be used correctly -- either convert the action area to a client component island or pass the edit trigger as a separate client component

**i18n keys**
- Add keys under `stores.branch.edit.dialog.title.{1-4}` and `stores.branch.edit.dialog.subtitle.{1-4}` for each step
- Add `stores.branch.edit.actions.submit`, `cancel`, `updating`, `back`, `next` keys
- Add `stores.branch.edit.validation.incompleteBasicInfo` and similar per-step validation messages
- Add `success.branch.updated` and `errors.branch.updateFailed`, `errors.branch.notFound` translation values
- Add keys in both `messages/es.json` and `messages/en.json`

## Existing Code to Leverage

**Edit Product pattern (`features/products/components/edit-form/`)**
- Complete reference implementation for the edit flow architecture: entry component with fetch-on-open, provider with bridge pattern, form content with submit logic, dialog header, and loading skeleton
- The `EditToCreateBridge` pattern is the key architectural decision that allows reusing all step components unchanged
- The `EditFormSync` inner component pattern for syncing provider dialog state should be replicated exactly

**Create Branch form (`features/stores/components/create-branch-form/`)**
- All 4 step components (BasicInfoStep, ContactStep, AddressStep, InventoryStep) will be reused directly via the `EditToCreateBridge` context bridging -- no modifications needed
- `CreateBranchProvider` and `CreateBranchContext` are the bridge target for the edit flow
- `CREATE_BRANCH_INITIAL_VALUES` and `CREATE_BRANCH_TOTAL_STEPS` constants are reused for the edit provider factory

**Existing update data layer (`features/stores/data/update-branch.data.ts`)**
- `updateBranchData(id, input)` already exists and handles the raw Prisma update
- The new service layer wraps this with ownership verification before calling it
- `UpdateBranchDataInput` type is already defined as `Partial<Omit<CreateBranchDataInput, 'storeId'>>`

**Store ownership check pattern (`features/stores/data/`)**
- `getOwnedStoreByIdData(storeId, userId)` is the standard ownership verification function used across the codebase
- Must be used in both the service layer and the get-for-edit action

**Activity logging (`features/global/utils/fire-log.ts`)**
- `fireLog()` is the fire-and-forget logging helper; `ACTIVITY_ACTIONS.BRANCH_UPDATED` and `ENTITY_TYPES.BRANCH` constants already exist
- Follow the same pattern as `updateProductAction` for placement after successful update

## Out of Scope
- Deleting branches (separate feature)
- Branch inventory management from the edit dialog (InventoryStep in edit mode should only show current assignment, not allow stock changes)
- Changing which branch is "main" with complex business logic (the isMain toggle in the form is a simple boolean field update, no cascading logic to unset other branches)
- Creating new branches from this dialog
- Image or logo upload for branches
- Geolocation or map integration for branch addresses
- Branch-level permissions or role management
- Bulk editing of multiple branches
- Branch archiving or soft-delete functionality
- Reordering or sorting branches from the edit dialog
