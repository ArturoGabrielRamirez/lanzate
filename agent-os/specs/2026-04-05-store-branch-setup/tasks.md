# Task Breakdown: Store Branch Setup Checklist

## Overview
Total Tasks: 5 task groups, 27 sub-tasks

## Task List

### Data & Action Layer

#### Task Group 1: getMainBranchSetupStatus Data Function & Action
**Dependencies:** None

- [x] 1.0 Complete data and action layer for main branch setup status
  - [x] 1.1 Write 4 focused tests for the data function and action
    - Test that `getMainBranchSetupStatusData` returns correct boolean flags when all fields are populated
    - Test that `getMainBranchSetupStatusData` returns `hasContact: false` only when BOTH phone AND email are null
    - Test that `getMainBranchSetupStatusAction` returns error when store is not owned by the user
    - Test that `getMainBranchSetupStatusAction` returns success with status flags for a valid owned store
    - Mock Prisma and `getOwnedStoreByIdData` per project patterns
  - [x] 1.2 Create `MainBranchSetupStatus` type in `features/stores/types/branch-setup.types.ts`
    - Fields: `branchId: string`, `storeId: string`, `hasAddress: boolean`, `hasOpeningHours: boolean`, `hasContact: boolean`
    - Export the type for use by data fn, action, and component
  - [x] 1.3 Create `features/stores/data/get-main-branch-setup-status.data.ts`
    - Use `prisma.branch.findFirst` with `where: { storeId, isMain: true }`
    - Select only: `id`, `phone`, `email`, `address`, `openingHours`, `storeId`
    - Compute boolean flags: `hasAddress` = `address !== null`, `hasOpeningHours` = `openingHours !== null` (and not empty array/object if applicable), `hasContact` = NOT (phone is null AND email is null)
    - Return `MainBranchSetupStatus` or `null` if no main branch found
    - Follow pattern from `features/stores/data/get-branch-for-edit.data.ts`
  - [x] 1.4 Add success/error message keys to `features/stores/constants/messages.ts`
    - Add `BRANCH_SETUP_STATUS_FETCHED` to `BRANCH_SUCCESS_MESSAGES`
    - Add `BRANCH_SETUP_NOT_FOUND` to `BRANCH_ERROR_MESSAGES` (for when main branch does not exist)
  - [x] 1.5 Create `features/stores/actions/get-main-branch-setup-status.action.ts`
    - Use `actionWrapper` + `requireAuth` pattern (follow `get-branch-for-edit.action.ts`)
    - Accept `storeId: string` as parameter
    - Verify store ownership via `getOwnedStoreByIdData`
    - Call `getMainBranchSetupStatusData(storeId)`
    - Return `formatSuccess` with `MainBranchSetupStatus` payload
  - [x] 1.6 Export new data fn and action from their respective barrel files (if barrel files exist)
  - [x] 1.7 Ensure data & action tests pass
    - Run ONLY the 4 tests written in 1.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 4 tests from 1.1 pass
- Data function correctly computes `hasAddress`, `hasOpeningHours`, `hasContact` flags
- `hasContact` is `false` only when both phone AND email are null
- Action verifies store ownership before returning data
- Type is defined in `features/stores/types/branch-setup.types.ts`

---

### Types & i18n

#### Task Group 2: i18n Keys and Message Constants
**Dependencies:** None (can run in parallel with Task Group 1)

- [x] 2.0 Complete i18n and message constant updates
  - [x] 2.1 Add all new i18n keys to `messages/en.json`
    - `store.branchSetup.title` -- "Complete your branch setup"
    - `store.branchSetup.description` -- "Your main branch is missing some information. Complete these steps to get your store ready."
    - `store.branchSetup.items.contact.label` -- "Contact information"
    - `store.branchSetup.items.contact.description` -- "Add a phone number or email so customers can reach you"
    - `store.branchSetup.items.address.label` -- "Branch address"
    - `store.branchSetup.items.address.description` -- "Set your branch location so customers can find you"
    - `store.branchSetup.items.openingHours.label` -- "Opening hours"
    - `store.branchSetup.items.openingHours.description` -- "Define your business hours so customers know when to visit"
    - `store.branchSetup.items.cta` -- "Set up"
    - `store.create.form.fields.branchSetupHint` -- "You can configure your main branch address and opening hours later from your store dashboard."
  - [x] 2.2 Add all equivalent i18n keys to `messages/es.json`
    - `store.branchSetup.title` -- "Completa la configuracion de tu sucursal"
    - `store.branchSetup.description` -- "Tu sucursal principal tiene informacion pendiente. Completa estos pasos para tener tu tienda lista."
    - `store.branchSetup.items.contact.label` -- "Informacion de contacto"
    - `store.branchSetup.items.contact.description` -- "Agrega un telefono o correo para que los clientes puedan contactarte"
    - `store.branchSetup.items.address.label` -- "Direccion de la sucursal"
    - `store.branchSetup.items.address.description` -- "Establece la ubicacion de tu sucursal para que los clientes te encuentren"
    - `store.branchSetup.items.openingHours.label` -- "Horarios de atencion"
    - `store.branchSetup.items.openingHours.description` -- "Define tus horarios de atencion para que los clientes sepan cuando visitarte"
    - `store.branchSetup.items.cta` -- "Configurar"
    - `store.create.form.fields.branchSetupHint` -- "Puedes configurar la direccion y horarios de tu sucursal principal mas tarde desde el panel de tu tienda."
  - [x] 2.3 Add checklist-related message key constants to `features/stores/constants/messages.ts`
    - Add `SETUP_STATUS_FETCHED` to `BRANCH_SUCCESS_MESSAGES`
    - Add `SETUP_NOT_FOUND` to `BRANCH_ERROR_MESSAGES`

**Acceptance Criteria:**
- Both `messages/en.json` and `messages/es.json` contain all 10 new keys each
- Keys are nested under the correct namespaces (`store.branchSetup.*`, `store.create.form.fields.*`)
- Message constants file updated with new keys
- No existing keys are modified or removed

---

### EditBranchForm initialStep Prop

#### Task Group 3: Add initialStep Support to EditBranchForm
**Dependencies:** None (can run in parallel with Task Groups 1 and 2)

- [x] 3.0 Complete initialStep prop for EditBranchForm
  - [x] 3.1 Write 3 focused tests for initialStep behavior
    - Test that `EditBranchForm` without `initialStep` opens on step 1 (default behavior unchanged)
    - Test that `EditBranchForm` with `initialStep={3}` calls `setStep(3)` after dialog opens
    - Test that `EditBranchForm` with an invalid `initialStep` (e.g., 0 or 6) does NOT call `setStep` (stays on step 1)
    - Mock `useEditBranchContext` and `getBranchForEditAction`
  - [x] 3.2 Add `initialStep?: number` to `EditBranchFormProps` in `features/stores/types/edit-branch-form.types.ts`
    - Optional number prop
    - Add to `EditBranchFormContentProps` as well so it can be threaded through
  - [x] 3.3 Update `EditBranchForm` in `features/stores/components/edit-branch-form/edit-branch-form.tsx`
    - Accept `initialStep` from props
    - Pass `initialStep` to `EditBranchFormContent`
    - Pass `initialStep` to `EditFormSync` component
  - [x] 3.4 Update `EditFormSync` to call `setStep(initialStep)` after `openDialog()`
    - In the mount effect, after `openDialog()`, check if `initialStep` is provided and valid (between 1 and 5)
    - If valid, call `setStep(initialStep)` in the same effect
    - The dialog should open directly on the target step
  - [x] 3.5 Ensure initialStep tests pass
    - Run ONLY the 3 tests written in 3.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 3 tests from 3.1 pass
- `EditBranchForm` opens on step 1 by default (no regression)
- When `initialStep` is provided and valid (1-5), form opens directly on that step
- Invalid values are ignored silently (form opens on step 1)
- No changes to `use-step.ts` or `create-multi-step-form-provider.tsx`

---

### UI Component

#### Task Group 4: BranchSetupChecklist Component
**Dependencies:** Task Groups 1, 2, 3

- [x] 4.0 Complete BranchSetupChecklist component
  - [x] 4.1 Write 3 focused tests for the checklist component
    - Test that checklist renders nothing (`null`) when all flags are `true`
    - Test that checklist renders the correct incomplete items when `hasContact: false, hasAddress: false, hasOpeningHours: true`
    - Test that each CTA button renders an `EditBranchForm` with the correct `initialStep` (contact=2, address=3, openingHours=5)
    - Mock `getMainBranchSetupStatusAction` response
  - [x] 4.2 Create `features/stores/components/branch-setup-checklist.tsx` as a server component
    - Import and call `getMainBranchSetupStatusAction(storeId)` at the top level
    - Return `null` if the action errors, has no payload, or all three flags are `true`
    - Props: `storeId: string`
  - [x] 4.3 Implement checklist item rendering
    - Render a Card-like container with heading (`store.branchSetup.title`) and description (`store.branchSetup.description`)
    - For each incomplete flag, render a checklist item with: icon, label (i18n), description (i18n), and a CTA button
    - Item order: contact (step 2) if `hasContact` is false, address (step 3) if `hasAddress` is false, opening hours (step 5) if `hasOpeningHours` is false
    - CTA button text: `store.branchSetup.items.cta`
    - Each CTA wraps/triggers `EditBranchForm` with `branchId`, `storeId`, and the corresponding `initialStep`
  - [x] 4.4 Style the checklist following existing design patterns
    - Use Tailwind classes consistent with the project's Card components
    - Use `Item` component or similar layout for each checklist row
    - Muted text for descriptions, appropriate spacing
    - Responsive: stack vertically on mobile, comfortable spacing on desktop
  - [x] 4.5 Ensure checklist component tests pass
    - Run ONLY the 3 tests written in 4.1
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 3 tests from 4.1 pass
- Component returns `null` when setup is complete (all flags true)
- Incomplete items render in correct order: contact, address, opening hours
- Each CTA button opens `EditBranchForm` on the correct step
- Uses i18n for all user-facing text
- Component is a server component (no `"use client"` directive at top)

---

### Integration

#### Task Group 5: Dashboard Integration & StoreSettingsStep Hint
**Dependencies:** Task Groups 1-4

- [x] 5.0 Complete integration into store dashboard and create store form
  - [x] 5.1 Write 2 focused tests for integration points
    - Test that `StoreDetail` renders `BranchSetupChecklist` and passes the store ID
    - Test that `StoreSettingsStep` renders the branch setup hint text
  - [x] 5.2 Update `StoreDetail` component to accept `storeId` and render `BranchSetupChecklist`
    - Destructure `store` from props (currently commented out in `StoreDetail`)
    - Pass `store.id` as `storeId` to `BranchSetupChecklist`
    - Place `BranchSetupChecklist` above `StoreComingSoon` in the JSX
  - [x] 5.3 Update `StoreDetailProps` type if needed to ensure `store` includes `id`
    - Check `features/stores/types/` for `StoreDetailProps` and verify `store.id` is available
  - [x] 5.4 Add informational hint to `StoreSettingsStep`
    - Add a `<p>` element below the existing `Item` toggle
    - Use muted text styling: `text-sm text-muted-foreground`
    - Content from i18n key: `store.create.form.fields.branchSetupHint`
    - No new fields, no interactivity -- purely informational
  - [x] 5.5 Ensure integration tests pass
    - Run ONLY the 2 tests written in 5.1
    - Do NOT run the entire test suite
  - [x] 5.6 Run all feature-specific tests together (from 1.1, 3.1, 4.1, 5.1)
    - Expected total: approximately 12 tests
    - Verify all pass together without conflicts

**Acceptance Criteria:**
- The 2 tests from 5.1 pass
- `BranchSetupChecklist` appears above `StoreComingSoon` on the store dashboard
- Checklist disappears automatically when all branch fields are complete
- `StoreSettingsStep` shows the informational hint below the isPublic toggle
- All 12 feature-specific tests pass when run together

---

## Execution Order

Recommended implementation sequence:

1. **Task Groups 1, 2, 3 in parallel** -- These are independent of each other:
   - Task Group 1: Data function + action (backend)
   - Task Group 2: i18n keys + message constants (config/content)
   - Task Group 3: EditBranchForm `initialStep` prop (client component)
2. **Task Group 4** -- BranchSetupChecklist component (depends on 1, 2, 3)
3. **Task Group 5** -- Dashboard integration + StoreSettingsStep hint (depends on all above)

## Key Reference Files

| Purpose | File |
|---------|------|
| Action pattern | `features/stores/actions/get-branch-for-edit.action.ts` |
| Data pattern | `features/stores/data/get-branch-for-edit.data.ts` |
| Type file (new) | `features/stores/types/branch-setup.types.ts` |
| Type file (edit) | `features/stores/types/edit-branch-form.types.ts` |
| EditBranchForm | `features/stores/components/edit-branch-form/edit-branch-form.tsx` |
| Checklist (new) | `features/stores/components/branch-setup-checklist.tsx` |
| StoreDetail | `features/stores/components/store-detail.tsx` |
| StoreSettingsStep | `features/stores/components/create-store-form/steps/store-settings-step.tsx` |
| Dashboard page | `app/[locale]/(private)/stores/[subdomain]/page.tsx` |
| Message constants | `features/stores/constants/messages.ts` |
| English i18n | `messages/en.json` |
| Spanish i18n | `messages/es.json` |
