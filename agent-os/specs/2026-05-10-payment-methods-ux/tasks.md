# Task Breakdown: Payment Methods UX — Sub-Dialog Config

## Overview

Total Tasks: 4 groups, 18 sub-tasks

This spec moves per-method config out of inline `Collapsible` card expansions and into a focused `Dialog` / bottom drawer, keeping the payment methods grid compact. It also adds an `inlineConfigMode` to avoid dialog-in-dialog when the step is reused inside the existing edit flow dialog.

Files touched:
- NEW: `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`
- MODIFIED: `features/stores/types/branch-payment-methods.types.ts`
- MODIFIED: `features/stores/components/create-branch-form/steps/payment-methods-step.tsx`
- MODIFIED: `features/stores/components/edit-branch-payment-methods/bridge-content.tsx`

---

## Task List

### Types Layer

#### Task Group 1: Extend branch-payment-methods.types.ts
**Dependencies:** None

- [x] 1.0 Complete types layer
  - [x] 1.1 Write 2 focused tests for the new prop types
    - Verify `PaymentMethodConfigDialogProps` is importable and all required fields (`open`, `config`, `onSave`, `onClose`) are present
    - Verify `PaymentMethodsStepProps` is importable and includes the optional `inlineConfigMode?: boolean` field
    - Run ONLY these 2 type-level tests (e.g., import + shape assertions) — do NOT run the full suite
  - [x] 1.2 Add `PaymentMethodConfigDialogProps` interface to `features/stores/types/branch-payment-methods.types.ts`
    - Fields: `open: boolean`, `config: BranchPaymentMethodConfig`, `onSave: (patch: BranchPaymentMethodConfig) => void`, `onClose: () => void`
    - Add JSDoc comment following the existing patterns in the file
    - Do NOT define this interface in the component file
  - [x] 1.3 Add `PaymentMethodsStepProps` interface to `features/stores/types/branch-payment-methods.types.ts`
    - Fields: `inlineConfigMode?: boolean`
    - Add JSDoc comment
    - Do NOT define this interface inline in the component file
  - [x] 1.4 Ensure type tests pass
    - Run ONLY the 2 tests written in 1.1
    - Verify TypeScript compilation passes with no new errors (`tsc --noEmit` scoped to the types file)

**Acceptance Criteria:**
- `PaymentMethodConfigDialogProps` and `PaymentMethodsStepProps` are exported from `branch-payment-methods.types.ts`
- No type definitions remain inline in any component file
- TypeScript compilation passes with no errors introduced by this change

---

### New Component Layer

#### Task Group 2: Build PaymentMethodConfigDialog
**Dependencies:** Task Group 1

- [x] 2.0 Complete new component
  - [x] 2.1 Write 3 focused tests for `PaymentMethodConfigDialog`
    - Test 1: Draft state is isolated — editing a field and pressing Cancel does NOT call `onSave`
    - Test 2: Pressing Save calls `onSave` with the accumulated draft patch
    - Test 3: Dialog renders the method name in `DialogTitle`
    - Run ONLY these 3 tests after writing them — do NOT run the full suite
  - [x] 2.2 Create `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`
    - Add `"use client"` directive (component uses `useState`)
    - Import props from `@/features/stores/types/branch-payment-methods.types` — never define inline
    - Import `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter` from `@/features/global/components/dialog/dialog`
    - Import `Button` from `@/features/global/components/button/button`
    - Import `InputField` from `@/features/global/components/form`
    - Import `PaymentCollectionDataFields` from `./payment-collection-data-fields`
    - Import `AdvancedPaymentSection` from `./advanced-payment-section`
    - Use `DialogContent size="md"` — not a sidebar, not a custom overlay
  - [x] 2.3 Implement draft state logic inside `PaymentMethodConfigDialog`
    - On `open` changes to `true`: copy incoming `config` prop into local `draft` state with `useState`
    - Update `draft` via `onChange` handlers passed to sub-components (do NOT mutate prop directly)
    - Save handler: call `onSave(draft)` then `onClose()`
    - Cancel handler: call `onClose()` only — draft is abandoned and re-initialized on next open
    - Use `useEffect` with `[open]` dependency to re-initialize draft when dialog reopens
  - [x] 2.4 Compose dialog body layout
    - `DialogHeader` > `DialogTitle`: display the method name (derive from `config.method` and `config.label`)
    - Scrollable middle section: `InputField` for custom label, then `PaymentCollectionDataFields` (only renders for TRANSFER/MERCADOPAGO — no guard needed here, the component handles it), then `AdvancedPaymentSection`
    - `DialogFooter`: Cancel `Button` (variant="outline") and Save `Button` (variant="default")
    - Do NOT use raw `div` wrappers where `DialogHeader`, `DialogFooter`, etc. already provide structure
  - [x] 2.5 Ensure component tests pass
    - Run ONLY the 3 tests written in 2.1
    - Verify draft isolation (Cancel does not leak edits)
    - Verify Save propagates the full draft

**Acceptance Criteria:**
- The 3 tests written in 2.1 pass
- Editing and canceling leaves the parent state unchanged
- Editing and saving calls `onSave` with the correct patched config
- Desktop renders as centered Dialog, mobile renders as Vaul bottom drawer (via `responsive="drawer-mobile"`)
- No prop interfaces defined inside the component file

---

### Refactor Layer

#### Task Group 3: Refactor PaymentMethodsStep
**Dependencies:** Task Groups 1 and 2

- [x] 3.0 Complete PaymentMethodsStep refactor
  - [x] 3.1 Write 3 focused tests for `PaymentMethodsStep`
    - Test 1 (create flow): Clicking ⚙️ on an enabled card opens `PaymentMethodConfigDialog` (dialog renders in the DOM)
    - Test 2 (create flow): `PaymentMethodConfigDialog` is absent when no card is selected
    - Test 3 (inline mode): When `inlineConfigMode={true}`, clicking ⚙️ shows the inline panel with a back button instead of opening a dialog
    - Run ONLY these 3 tests — do NOT run the full suite
  - [x] 3.2 Accept `PaymentMethodsStepProps` and destructure `inlineConfigMode`
    - Import `PaymentMethodsStepProps` from `@/features/stores/types/branch-payment-methods.types`
    - Update function signature: `export function PaymentMethodsStep({ inlineConfigMode = false }: PaymentMethodsStepProps)`
  - [x] 3.3 Replace `openConfig` state with `configOpen: string | null` state
    - Rename existing `openConfig` state to `configOpen` for clarity with the spec
    - Add `detailKey: string | null` state for inline mode panel tracking
    - Keep all existing helper functions (`sync`, `updateMethod`, `handleToggle`, `confirmAddCustom`, `removeCustom`) — no behavioral changes to these
  - [x] 3.4 Remove Collapsible wrappers from card rendering
    - Remove the `Collapsible` root component wrapping each card
    - Remove `CollapsibleContent` block (the config fields section inside the card)
    - Remove `CollapsibleTrigger` from the configure button wrapper
    - Replace the card root with a plain `div` with the existing `rounded-lg border p-3` classes (a flat card — no Collapsible needed)
    - The configure button's `onClick` should call: `inlineConfigMode ? setDetailKey(key) : setConfigOpen(key)`
    - Remove imports for `Collapsible`, `CollapsibleContent`, `CollapsibleTrigger` from this file
    - Keep the configure button variant logic: `variant={hasConfig ? "secondary" : "outline"}`
  - [x] 3.5 Add single `PaymentMethodConfigDialog` instance outside the grid (create flow)
    - Render `PaymentMethodConfigDialog` once, below the grid, outside the `.map()`
    - `open={!!configOpen && !inlineConfigMode}`
    - `config`: find the method in `methods` where `getKey(m) === configOpen` — guard for undefined
    - `onSave`: call `updateMethod(configOpen, patch)` then `setConfigOpen(null)`
    - `onClose`: `setConfigOpen(null)`
    - Only render when `!inlineConfigMode`
  - [x] 3.6 Implement inline panel view for edit flow (`inlineConfigMode={true}`)
    - When `detailKey` is non-null, render an inline panel instead of the grid
    - Inline panel structure (using existing global components, no new raw div layouts beyond necessary flex/stack):
      - Back button (variant="ghost", ArrowLeft icon) that calls `setDetailKey(null)`
      - Method name as a heading (`<h3>` or appropriate text element)
      - `InputField` for custom label
      - `PaymentCollectionDataFields`
      - `AdvancedPaymentSection`
      - Save and Cancel `Button` row at the bottom
    - Save calls `updateMethod(detailKey, draft)` and `setDetailKey(null)`
    - Cancel calls `setDetailKey(null)` only
    - The inline panel uses its own local `draft` state initialized when `detailKey` changes — same isolation pattern as `PaymentMethodConfigDialog`
  - [x] 3.7 Ensure refactor tests pass
    - Run ONLY the 3 tests written in 3.1
    - Verify dialog opens in create flow
    - Verify inline panel renders in inline mode
    - Verify no Collapsible-related DOM nodes remain in the card grid

**Acceptance Criteria:**
- The 3 tests written in 3.1 pass
- Cards are compact and have uniform height (no expanded inline fields)
- ⚙️ button opens `PaymentMethodConfigDialog` in create flow
- ⚙️ button shows inline panel in `inlineConfigMode={true}`
- No `Collapsible`, `CollapsibleContent`, or `CollapsibleTrigger` imports remain in this file
- `PaymentMethodsStepProps` is imported from types — not defined inline

---

### Edit Flow Integration

#### Task Group 4: Wire BridgeContent + Test Coverage Review
**Dependencies:** Task Group 3

- [x] 4.0 Complete edit flow integration and test gap analysis
  - [x] 4.1 Pass `inlineConfigMode={true}` from `BridgeContent` to `PaymentMethodsStep`
    - Open `features/stores/components/edit-branch-payment-methods/bridge-content.tsx`
    - Change `<PaymentMethodsStep />` to `<PaymentMethodsStep inlineConfigMode={true} />`
    - No other changes to this file — the save/cancel actions and provider wrapper remain as-is
  - [x] 4.2 Review existing tests from Task Groups 1–3
    - Review the 2 type tests (Task 1.1)
    - Review the 3 dialog component tests (Task 2.1)
    - Review the 3 step refactor tests (Task 3.1)
    - Total existing: 8 tests
  - [x] 4.3 Write up to 5 additional strategic tests for critical gaps
    - Gap 1 (edit flow integration): Render `BridgeContent` and verify ⚙️ opens inline panel (not a dialog) when inside the edit context
    - Gap 2 (draft isolation end-to-end): Open inline panel in edit flow, edit a field, Cancel — verify parent `methods` array is unchanged
    - Gap 3 (save end-to-end): Open config dialog in create flow, edit label, Save — verify the card list reflects the new label
    - Add additional tests only if a critical create-or-edit user workflow has no coverage after the above 3
    - Maximum of 5 new tests total in this task group
  - [x] 4.4 Run all feature-specific tests
    - Run ONLY tests related to this spec (tests from 1.1, 2.1, 3.1, and 4.3)
    - Expected total: approximately 8–13 tests
    - Do NOT run the full application test suite
    - Verify all pass

**Acceptance Criteria:**
- `BridgeContent` passes `inlineConfigMode={true}` to `PaymentMethodsStep`
- No dialog-in-dialog scenario possible in the edit flow
- All 8–13 feature-specific tests pass
- No more than 5 new tests added in this group
- No changes made to `advanced-payment-section.tsx`, `payment-collection-data-fields.tsx`, or `edit-branch-payment-methods-dialog.tsx`

---

## Execution Order

Recommended implementation sequence:

1. **Types Layer** (Task Group 1) — establish the type contracts that all other groups depend on
2. **New Component** (Task Group 2) — build `PaymentMethodConfigDialog` in isolation; it has no dependency on the step refactor
3. **Refactor Layer** (Task Group 3) — refactor `PaymentMethodsStep` to use the new dialog and the inline panel; depends on Groups 1 and 2
4. **Edit Flow Integration** (Task Group 4) — wire `BridgeContent`, review tests, fill critical gaps; depends on Group 3

## Convention Reminders for Implementers

- All prop interfaces (`PaymentMethodConfigDialogProps`, `PaymentMethodsStepProps`) must live in `features/stores/types/branch-payment-methods.types.ts` — never inline in component files
- Import paths always use `@/` aliases, never relative `../../` paths
- Components call actions only — no direct service or data-layer imports
- Dialog on desktop, `responsive="drawer-mobile"` for mobile — never sidebar drawers
- Use existing global components (`Dialog`, `Button`, `InputField`) before introducing new raw div layouts
- No Prisma imports in components or actions files
- Commit prefix convention: `feature/`, `fix/`, or `refactor/` only
