# Specification: Store Branch Setup Checklist

## Goal
Show merchants a setup checklist on their store dashboard that highlights incomplete main branch fields (address, opening hours, contact) and lets them jump directly to the relevant edit step, disappearing automatically once everything is configured.

## User Stories
- As a merchant who just created a store, I want to see what is missing from my main branch so that I can complete the setup without hunting through settings.
- As a merchant returning to my dashboard, I want to quickly fill in my branch address or opening hours so that my store is ready for customers.

## Specific Requirements

**Fetch main branch setup status**
- Create a data function `getMainBranchSetupStatus.data.ts` that queries the main branch (`isMain: true`) for the given store, selecting only `id`, `phone`, `email`, `address`, `openingHours`, and `storeId`
- Create a corresponding server action `getMainBranchSetupStatus.action.ts` using `actionWrapper` + `requireAuth`, verifying store ownership before returning data
- Return a plain object with boolean flags: `hasAddress`, `hasOpeningHours`, `hasContact` (contact is incomplete only when both phone AND email are null)
- Include the `branchId` and `storeId` in the response so the checklist can pass them to `EditBranchForm`
- Define a `MainBranchSetupStatus` type in `features/stores/types/branch-setup.types.ts`

**BranchSetupChecklist component**
- Create `features/stores/components/branch-setup-checklist.tsx` as a server component that calls the action and renders the checklist
- Render nothing (return `null`) when all three flags are `true` (setup complete)
- Each incomplete item shows: an icon, a label (i18n), a short description (i18n), and a CTA button that opens `EditBranchForm` at the relevant step
- Checklist items in order: contact (step 2, only if `hasContact` is false), address (step 3), opening hours (step 5)
- Use a Card-like container with a heading such as "Complete your branch setup" (i18n key: `store.branchSetup.title`)

**Add initialStep prop to EditBranchForm**
- Add an optional `initialStep` prop (number) to `EditBranchFormProps` in `features/stores/types/edit-branch-form.types.ts`
- In `EditBranchForm`, after the branch data loads and the provider mounts, call `setStep(initialStep)` if `initialStep` is provided and valid (between 1 and 5)
- The `EditFormSync` component already runs on mount; the `setStep` call should happen in the same effect cycle, after `openDialog()`, so the dialog opens directly on the target step
- Pass `initialStep` through to `EditBranchFormContent` and into the `Stepper` via `initialStep` or by calling `setStep` in an effect before first render of stepper content

**Integrate checklist into store dashboard page**
- Place `BranchSetupChecklist` inside `StoreDetail` (or directly in the store dashboard page `app/[locale]/(private)/stores/[subdomain]/page.tsx`)
- The checklist should appear above the main dashboard content (currently a `StoreComingSoon` placeholder)
- Pass `storeId` from the store object already fetched by `getStoreDetailAction`

**Add informational hint to StoreSettingsStep**
- In `StoreSettingsStep` (the last step of Create Store form), add a read-only informational note below the existing isPublic toggle
- Use the existing `Item` component or a simple paragraph with muted styling
- i18n key: `store.create.form.fields.branchSetupHint`
- Text content: "You can configure your main branch address and opening hours later from your store dashboard."
- No new fields, no interactivity -- purely informational

**i18n keys**
- Add all new keys to both `es.json` and `en.json` under appropriate namespaces
- Keys needed: `store.branchSetup.title`, `store.branchSetup.description`, `store.branchSetup.items.contact.label`, `store.branchSetup.items.contact.description`, `store.branchSetup.items.address.label`, `store.branchSetup.items.address.description`, `store.branchSetup.items.openingHours.label`, `store.branchSetup.items.openingHours.description`, `store.branchSetup.items.cta`, `store.create.form.fields.branchSetupHint`

## Existing Code to Leverage

**`features/stores/data/get-branch-for-edit.data.ts`**
- Shows the pattern for querying a branch with Prisma `findUnique` and selecting specific fields
- The new `getMainBranchSetupStatus` data function follows the same pattern but uses `findFirst` with `where: { storeId, isMain: true }` instead of `findUnique` by `branchId`
- Only needs to select the fields required for completeness checks (no need for `branchCount`)

**`features/stores/actions/get-branch-for-edit.action.ts`**
- Demonstrates the `actionWrapper` + `requireAuth` + ownership verification pattern to replicate for the new setup status action
- Uses `getOwnedStoreByIdData` for ownership check -- reuse the same function

**`features/stores/components/edit-branch-form/edit-branch-form.tsx` + `edit-branch-provider.tsx`**
- `EditBranchForm` is the entry point; it manages dialog state and fetches branch data on open
- The provider exposes `setStep` via `useEditBranchContext` / `useCreateBranchContext`, which the `EditFormSync` component can use to set the initial step
- `EditBranchFormContent` renders the `Stepper` with `currentStep={step}` and `onStepChange={setStep}`, so calling `setStep` before first stepper render navigates directly

**`features/stores/components/create-store-form/steps/store-settings-step.tsx`**
- Simple step component using `Item` component and `useTranslations`
- The hint should be added as an additional element below the existing `Item` toggle, using muted text styling consistent with description text elsewhere

**`features/global/factories/create-multi-step-form-provider.tsx` + `features/global/hooks/use-step.ts`**
- `useStep` initializes `currentStep` to 1 via `useState(1)`; `setStep` accepts any number between 1 and `maxStep`
- No changes needed to these factory/hook files; `setStep` already supports jumping to any valid step number

## Out of Scope
- Wheel picker, overlap validation, or copy-schedule for opening hours (separate branch per `project_opening_hours_future.md`)
- Store settings editing (separate feature)
- Multi-branch checklist -- only the main branch is checked
- Manual dismiss or "skip" button for the checklist (it disappears automatically when complete)
- Progress bar or percentage indicator
- Onboarding wizard or guided tour flow
- Push notifications or email reminders about incomplete setup
- Reordering or customizing which checklist items appear
- Branch creation from the checklist (only editing the existing main branch)
- Animating the checklist items as they complete
