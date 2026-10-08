# Task Breakdown: Complete Keyboard Accessibility for POS / In-Store Use

## Overview

Total Tasks: 8 task groups, 2 phases.
Phase 1 fixes infrastructure so every dialog blocks global shortcuts, audits all existing keys, and enables keyboard entry/exit in the most critical POS flows.
Phase 2 extends full keyboard coverage to every list, table, and admin section, and ensures every shortcut has an inline hint badge.

---

## Task List

---

### Phase 1 — Infrastructure & POS-Critical Fixes

---

#### Task Group 1: Universal Modal Shortcut Blocking
**Dependencies:** None

- [ ] 1.0 Integrate `useModalShortcutBlock` into the global `DialogContent` component
  - [ ] 1.1 Write 2-4 focused tests
    - Test that `modalDepth` increments when `DialogContent` mounts (any render path)
    - Test that `modalDepth` decrements when `DialogContent` unmounts
    - Test that nested dialogs produce depth > 1 and resolve to 0 after both unmount
    - Test that a global shortcut handler receives `modalDepth.get() > 0` and does not fire
  - [ ] 1.2 Add `useModalShortcutBlock()` call inside `DialogContent` in `features/global/components/dialog/dialog.tsx`
    - Place the call after the existing `useDialogContext()` and `useTranslations()` calls, before the render return
    - The hook must be called unconditionally in all three render paths (default/desktop, `drawer-mobile`, `fullscreen-mobile`) — it already covers this because the hook call lives at the top of `DialogContent` before the conditional branch
    - Do NOT add per-dialog manual placements; this single integration is the sole source of the block for all global `Dialog`-based modals
  - [ ] 1.3 Audit sheets and drawers that do NOT use the global `DialogContent` wrapper
    - Search the codebase for Radix `Sheet`, standalone `Drawer`, or raw `div` overlays that manage their own open state
    - For each found: add `useModalShortcutBlock()` call inside the content component following the same `useEffect` pattern
    - Document findings in a code comment at the top of each affected file
  - [ ] 1.4 Verify `CheckoutSuccessOverlay` is excluded here — it will get its own `modalDepth` integration in Task Group 3
  - [ ] 1.5 Run the 2-4 tests written in 1.1

**Acceptance Criteria:**
- All 2-4 tests from 1.1 pass
- Every `Dialog`-based modal in the app automatically increments/decrements `modalDepth` without any per-dialog code change
- Nested modals (depth > 1) accumulate and resolve correctly
- No class-based components introduced; prop types for any new types are defined in a `types/` file

---

#### Task Group 2: Shortcut Audit and Key Reassignment
**Dependencies:** Task Group 1 (modal blocking must be confirmed working before audit results cascade)

- [ ] 2.0 Audit every key in `KEYBOARD_SHORTCUTS` and apply any reassignments
  - [ ] 2.1 Write 2-4 focused tests
    - Test that every entry in `KEYBOARD_SHORTCUTS` has a non-empty `descriptionKey` and a `keyCombo`
    - Test that no two active (non-`comingSoon`) entries in the same category share the same `keyCombo`
    - Test that `orderDetailShortcuts` hint array contains the correct keys after reassignment
  - [ ] 2.2 Conduct the audit — evaluate every key on two axes
    - Mnemonic fit: does the Spanish word for the action start with or strongly suggest the key? Document each evaluation as a comment in `keyboard-shortcuts.ts`
    - Ergonomic comfort: is the key reachable without awkward hand movement? Flag any keys that require a stretch
    - Browser/OS conflicts: cross-check against known conflicts (Ctrl+W, Ctrl+T, Ctrl+N, Ctrl+P, F5). Single-letter plain keys are generally safe; document any that are not
  - [ ] 2.3 Apply reassignments in `features/global/constants/keyboard-shortcuts.ts`
    - Update `KEYBOARD_SHORTCUTS` registry entries with corrected `keyCombo` values
    - Cascade every change to all affected hint arrays in the same file (e.g., `storeNavShortcuts`, `profileMainShortcuts`, `orderDetailShortcuts`)
    - Update `use-keyboard-shortcuts.ts` and `use-global-shortcuts.ts` handler keys to match the registry
    - Verify the skip-path for `A` (global toggle skips the profile page) remains correct after audit; add an inline comment in `use-global-shortcuts.ts` explaining the skip
  - [ ] 2.4 Remove `comingSoon: true` from every registry entry whose handler is implemented in this spec
    - Do NOT remove `comingSoon` from entries whose handlers are NOT yet implemented — those remain flagged
  - [ ] 2.5 Run the 2-4 tests written in 2.1

**Acceptance Criteria:**
- All 2-4 tests from 2.1 pass
- Every active shortcut has documented mnemonic rationale
- No browser/OS conflict exists among active entries
- `KEYBOARD_SHORTCUTS` is the sole source of truth; all hint arrays and hook files are consistent with it
- All new strings use `next-intl` via the `shortcuts` namespace

---

#### Task Group 3: CheckoutSuccessOverlay — Proper Dialog Behavior
**Dependencies:** Task Group 1 (modalDepth pattern confirmed)

- [ ] 3.0 Upgrade `features/sales/components/checkout-success-overlay.tsx` to behave as a proper accessible dialog
  - [ ] 3.1 Write 2-4 focused tests
    - Test that `modalDepth` increments on mount and decrements on unmount
    - Test that `Enter` and `Space` keys call `onClose`
    - Test that `aria-modal` and `role="dialog"` attributes are present in the rendered output
    - Test that `aria-live="assertive"` region is present
  - [ ] 3.2 Convert the root element to a proper dialog container
    - Replace the raw `div` root with `role="dialog"`, `aria-modal="true"`, `aria-labelledby` pointing to the sale-processed heading element's `id`
    - Add an `aria-live="assertive"` region inside the overlay so screen readers announce the success message immediately on mount
    - All aria label strings must use `next-intl` from the `global` namespace following existing patterns
  - [ ] 3.3 Replace `useHotkeys('*', onClose)` with specific keys only
    - Register `enter` and `space` via `useHotkeys`, both with `{ enableOnFormTags: true }` since the overlay is not a form context
    - Keep `AUTO_DISMISS_MS = 2000` timer unchanged
  - [ ] 3.4 Integrate `modalDepth` via `useEffect`
    - Call `modalDepth.push()` on mount and `modalDepth.pop()` on unmount inside a `useEffect(() => { ... return () => { ... } }, [])`
    - Do NOT call push/pop directly outside effects
  - [ ] 3.5 Focus the overlay container div on mount
    - Add a `ref` to the container div
    - In a `useEffect`, call `ref.current?.focus()` on mount so keyboard users can dismiss immediately without tabbing
    - Add `tabIndex={-1}` to the container so it is programmatically focusable but not in the natural Tab order
  - [ ] 3.6 Run the 2-4 tests written in 3.1

**Acceptance Criteria:**
- All 2-4 tests from 3.1 pass
- Overlay is announced by screen readers immediately on mount via `aria-live="assertive"`
- Global shortcuts are blocked while the overlay is visible
- Only `Enter` and `Space` dismiss the overlay by keyboard
- Auto-dismiss timer behavior is unchanged
- No custom CSS introduced; Tailwind only
- Prop types (if any new props are added) defined in `features/sales/types/`

---

#### Task Group 4: Order Detail — Action Dialog Shortcuts (P1)
**Dependencies:** Task Group 1 (modalDepth integration confirmed)

- [ ] 4.0 Extend `OrderDetailKeyboardShortcutsProvider` with three new action shortcuts
  - [ ] 4.1 Write 2-4 focused tests
    - Test that `P` calls `onOpenAddPayment` when `modalDepth === 0` and `hintMode !== 'disabled'`
    - Test that `E` calls `onOpenDispatch` under the same guards
    - Test that `R` calls `onOpenRefund` under the same guards
    - Test that none of the three handlers fire when `modalDepth > 0`
  - [ ] 4.2 Extend `features/sales/components/order-detail/order-detail-keyboard-shortcuts-provider.tsx`
    - Add three new `useHotkeys` registrations: `p` = pago (Add Payment), `e` = enviar (Dispatch), `r` = reembolso (Refund)
    - Each registration must check `modalDepth.get() === 0` and `hintMode !== 'disabled'` before calling its callback
    - Use `enableOnFormTags: false` for all three single-letter shortcuts
    - The provider receives `onOpenAddPayment`, `onOpenDispatch`, `onOpenRefund` as callback props — it must NOT import any dialog component directly
    - Define the new prop types in the feature's `types/` file; do NOT inline them in the component file
  - [ ] 4.3 Wire the callbacks from the order detail parent page/content component
    - Pass the open-state setter for each dialog as the corresponding callback prop
    - Confirm the three dialogs (`add-payment-dialog.tsx`, `dispatch-dialog.tsx`, `refund-order-dialog.tsx`) already exist in `features/sales/components/order-detail/` — no new dialog components needed
  - [ ] 4.4 Update `orderDetailShortcuts` hint array in `keyboard-shortcuts.ts`
    - Add `{ keys: ['P'], label: 'Pago' }`, `{ keys: ['E'], label: 'Enviar' }`, `{ keys: ['R'], label: 'Reembolso' }` entries
    - Confirm no key conflicts with existing `C` (copy) and `Esc` (back) entries in the same context
  - [ ] 4.5 Run the 2-4 tests written in 4.1

**Acceptance Criteria:**
- All 2-4 tests from 4.1 pass
- `P`, `E`, `R` each open the correct dialog from the order detail page when no modal is open
- None of the shortcuts fire when a dialog is already open (`modalDepth > 0`)
- `hintMode === 'disabled'` renders all three shortcuts inert
- Hint array is updated; hint badges will be wired in Task Group 8 (P2-7)

---

#### Task Group 5: Multi-Step Form Keyboard Navigation — Shared Hook
**Dependencies:** Task Group 1 (modalDepth pattern confirmed)

- [ ] 5.0 Create `useMultiStepFormKeyboard` and consume it in both multi-step forms
  - [ ] 5.1 Write 2-5 focused tests
    - Test that `Enter` calls `onNext` when `step < totalSteps` and the active element is not `textarea` or `select`
    - Test that `Enter` calls `onClose` (submit) when `step === totalSteps`
    - Test that `Enter` does NOT fire when `document.activeElement` is a `textarea`
    - Test that `Esc` calls `onClose` when `step === 1`
    - Test that `Esc` calls `onBack` when `step > 1`
  - [ ] 5.2 Create `features/global/hooks/use-multi-step-form-keyboard.ts`
    - Signature: `useMultiStepFormKeyboard({ step, totalSteps, isStepValid, onNext, onBack, onClose, disabled })`
    - `Enter` handler: use `enableOnFormTags: true`; inside the handler, bail out early if `document.activeElement?.tagName` is `'TEXTAREA'` or `'SELECT'`; call `onNext()` when `step < totalSteps` and `isStepValid`, call `onClose()` on the final step
    - `Esc` handler: use `enableOnFormTags: true`; call `onClose()` when `step === 1`, call `onBack()` when `step > 1`
    - Both handlers must check `modalDepth.get() === 0` and `!disabled` before executing
    - The hook is a pure `useHotkeys`-based hook; it renders nothing and returns nothing (void)
    - Export type for props from `features/global/types/use-multi-step-form-keyboard.types.ts`
  - [ ] 5.3 Consume `useMultiStepFormKeyboard` in `CreateProductFormContent`
    - Location: `features/products/components/create-form/`
    - Read `step`, `totalSteps`, `goToNextStep`, `goToPreviousStep`, `isStepValid` from the existing multi-step form context (created by `createMultiStepFormProvider`)
    - Wire `onNext` to `goToNextStep`, `onBack` to `goToPreviousStep`, `onClose` to `onOpenChange(false)`
    - `disabled` is derived from `hintMode === 'disabled'` via `useKeyboardShortcutsStore`
  - [ ] 5.4 Consume `useMultiStepFormKeyboard` in `CreateBranchFormContent`
    - Location: `features/stores/components/create-branch-form/`
    - Same wiring pattern as 5.3
  - [ ] 5.5 Remove `comingSoon: true` from `productFormSubmit` and `branchFormSubmit` entries in `KEYBOARD_SHORTCUTS`
    - Update their corresponding hint arrays
  - [ ] 5.6 Run the 2-5 tests written in 5.1

**Acceptance Criteria:**
- All 2-5 tests from 5.1 pass
- `Enter` advances steps and submits the final step in both forms
- `Enter` does not interfere with native textarea or select behavior
- `Esc` navigates back through steps and closes on step 1
- Hook logic is not duplicated; both forms consume the shared hook
- Prop types live in `features/global/types/`; no inline interface definitions

---

#### Task Group 6: Focus-Visible Ring Audit — POS-Critical Flows
**Dependencies:** Task Groups 3, 4, 5 (flows must be fully implemented before auditing them)

- [ ] 6.0 Audit and fix `focus-visible` rings across all POS-critical interactive elements
  - [ ] 6.1 Write 2-3 focused tests
    - Test that the checkout button in the POS page has `focus-visible:ring` classes applied (snapshot or class assertion)
    - Test that the dialog close (X) button in the checkout dialog has `focus-visible:ring` classes
    - Test that the `CheckoutSuccessOverlay` container receives focus on mount
  - [ ] 6.2 Audit the POS / new-sale page (`pos-page.tsx`, `pos-search-bar.tsx`, `pos-cart-items.tsx`, `pos-checkout-footer.tsx`)
    - For every button, link, and input: confirm `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` (or the exact shadcn/ui equivalent already used by nearby components) is present
    - Do NOT use `:focus` — only `focus-visible:` Tailwind prefix
    - Do NOT introduce custom CSS
    - Use `cn()` from `@/features/core/utils` when combining conditional class strings
  - [ ] 6.3 Audit the checkout form dialog (`features/sales/components/checkout-form/`)
    - Covers: payment fields, mode selector buttons, fulfillment toggle, confirm button, dialog close (X) button
    - Ensure `ShortcutsToggle` and `ShortcutsHeaderBar` interactive elements have focus rings
  - [ ] 6.4 Audit `CheckoutSuccessOverlay` (upgraded in Task Group 3)
    - Confirm the container `div` has `focus-visible:ring` when focused programmatically
  - [ ] 6.5 Audit the order detail page and its three action dialogs
    - Files: `order-detail-content.tsx`, `add-payment-dialog.tsx`, `dispatch-dialog.tsx`, `refund-order-dialog.tsx`
    - Includes: dialog close (X) buttons, action buttons, and any link elements
  - [ ] 6.6 Audit create product form (`features/products/components/create-form/`) and create branch form (`features/stores/components/create-branch-form/`)
    - Includes: step navigation buttons (Next, Back), input fields, select triggers, and the dialog close (X) button
  - [ ] 6.7 Run the 2-3 tests written in 6.1

**Acceptance Criteria:**
- All 2-3 tests from 6.1 pass
- Every interactive element in the audited flows shows a visible ring on keyboard focus
- Mouse clicks do NOT produce focus rings (`:focus-visible` pseudo-class ensures this)
- No custom CSS files modified; all changes are Tailwind utility classes
- Radix UI / shadcn/ui built-in focus management patterns are preserved

---

### Phase 2 — Full List / Admin Coverage

---

#### Task Group 7: List Keyboard Navigation, In-Row Actions, and Pagination Shortcuts
**Dependencies:** Task Groups 1–6 fully complete (infrastructure must be stable)

- [ ] 7.0 Build `useListKeyboardNav`, integrate it in every list, add in-row action shortcuts, and add pagination shortcuts
  - [ ] 7.1 Write 3-6 focused tests
    - Test that `ArrowDown` increments `selectedIndex` and clamps at `items.length - 1`
    - Test that `ArrowUp` decrements `selectedIndex` and clamps at 0
    - Test that `selectedIndex` resets to `null` when the `items` reference changes
    - Test that `onSelect` is called with the correct item and index on each navigation
    - Test that the product list `Enter` key calls `onOpenEdit` when `selectedIndex !== null` and `modalDepth === 0`
    - Test that `,` (comma) calls `goToPrevPage` and `.` (period) calls `goToNextPage` when `totalPages > 1`
  - [ ] 7.2 Create `features/global/hooks/use-list-keyboard-nav.ts`
    - Generic signature: `useListKeyboardNav<T>({ items, onSelect, disabled })`
    - Manages `selectedIndex` state internally; exposes `selectedIndex` and `selectedRowRef` (a `RefObject<HTMLElement>`) for consumers to attach to the selected row DOM element
    - `ArrowDown`: increment, clamped to `items.length - 1`, use `enableOnFormTags: true` (arrow keys do not conflict with text editing)
    - `ArrowUp`: decrement, clamped to 0, use `enableOnFormTags: true`
    - On index change: call `onSelect(items[index], index)` and `selectedRowRef.current?.scrollIntoView({ block: 'nearest' })`
    - On `items` reference change (dependency): reset `selectedIndex` to `null`
    - Guards: `modalDepth.get() === 0` and `!disabled` (disabled should be `hintMode === 'disabled'`)
    - Export the hook's return type from `features/global/types/use-list-keyboard-nav.types.ts`
    - The selected row element must receive `ring-2 ring-primary` — the consumer applies these classes via `cn()` based on `selectedIndex === rowIndex`
  - [ ] 7.3 Integrate `useListKeyboardNav` in the product list
    - Location: the client component that renders the product list rows (likely `product-list-container.tsx` or a keyboard provider alongside it)
    - Follow the `OrderDetailKeyboardShortcutsProvider` pattern: create a `ProductListKeyboardProvider` null-rendering client component if the list container is a server component
    - In-row actions (register via `useHotkeys`, all guarded by `selectedIndex !== null`, `modalDepth.get() === 0`, `hintMode !== 'disabled'`):
      - `enter` / `e`: open Edit Product dialog for selected row; use `enableOnFormTags: false` for `e`
      - `delete` (Supr): open Delete Product confirmation for selected row
    - Apply `ring-2 ring-primary` highlight class to the selected row via `cn()` based on `selectedIndex === rowIndex`
  - [ ] 7.4 Integrate `useListKeyboardNav` in the order list
    - Location: `features/sales/components/order-list-container.tsx` or a sibling keyboard provider
    - In-row actions:
      - `enter`: navigate to order detail page for selected row using Next.js `router.push`
      - `p`: print / download receipt — fire only when that action is available for the selected order's status; guard via the `disabled` state of the print action button; use `enableOnFormTags: false`
  - [ ] 7.5 Integrate `useListKeyboardNav` in operations sub-lists
    - Applies to: branches list, employees list, suppliers list, purchase orders list — each within `features/stores/components/`
    - Branches / employees / suppliers in-row actions: `enter` / `e` open the Edit dialog for the selected row
    - Purchase orders in-row action: `enter` navigates to purchase order detail
    - Each list may require its own keyboard provider component if the list container is server-rendered
  - [ ] 7.6 Add pagination shortcuts to all paginated list views
    - Register `,` = previous page and `.` = next page via `useHotkeys` inside each list's keyboard provider
    - Guards: `modalDepth.get() === 0`, `hintMode !== 'disabled'`, and `totalPages > 1`
    - Wire to `usePaginationParams` (already in `features/global/hooks/use-pagination-params.ts`): call the hook's existing page-change mechanism
    - Use `enableOnFormTags: false` for both `,` and `.`
    - Applies to: product list, order list, all operations sub-lists
  - [ ] 7.7 Add new hint arrays to `features/global/constants/keyboard-shortcuts.ts`
    - `productListShortcuts`: `↑↓` navegar, `E` editar, `Supr` eliminar, `C` crear, `,`/`.` páginas
    - `orderListShortcuts`: `↑↓` navegar, `Enter` ver detalle, `P` imprimir, `,`/`.` páginas
    - `operationsSubListShortcuts`: `↑↓` navegar, `Enter`/`E` editar, `B` agregar, `,`/`.` páginas
  - [ ] 7.8 Run the 3-6 tests written in 7.1

**Acceptance Criteria:**
- All 3-6 tests from 7.1 pass
- `ArrowUp`/`ArrowDown` navigate rows with visible `ring-2 ring-primary` highlight on the selected row
- `scrollIntoView` keeps the selected row visible without page reloads
- Selection resets automatically when list data changes or a filter is applied
- In-row action shortcuts fire correctly and respect all guards
- Pagination shortcuts change the page only when `totalPages > 1` and no modal is open
- No logic is duplicated across list types; all consume the shared `useListKeyboardNav` hook
- Prop types for any new components or hooks live in `types/` files

---

#### Task Group 8: Inline Hint Completeness, Profile Shortcuts, Settings Save, Order Detail Print, and Tab Order Audit
**Dependencies:** Task Groups 1–7 fully complete

- [ ] 8.0 Complete all Phase 2 finishing tasks: hint badges, profile handlers, settings save, order detail print, tab order
  - [ ] 8.1 Write 3-5 focused tests
    - Test that `resolveShortcuts()` in `ShortcutsHeaderBar` returns `productListShortcuts` for the product list URL path
    - Test that `resolveShortcuts()` returns `orderListShortcuts` for the order list URL path
    - Test that `P` calls `onOpenPrint` in `OrderDetailKeyboardShortcutsProvider` when the action is not disabled and `modalDepth === 0`
    - Test that the profile `A` key calls `onAvatar` and `B` calls `onBanner` (no `comingSoon` guard)
  - [ ] 8.2 Extend `resolveShortcuts()` in `features/global/components/keyboard-shortcuts/shortcuts-header-bar.tsx`
    - Add cases for: product list URL path → `productListShortcuts`, order list URL path → `orderListShortcuts`, operations sub-list URL paths → `operationsSubListShortcuts`
    - Follow existing `case` pattern in `resolveShortcuts()`
  - [ ] 8.3 Ensure every new action button added in Phase 1 and Phase 2 shows an inline hint badge in `hintMode === 'inline'`
    - Order detail action buttons (Add Payment `P`, Dispatch `E`, Refund `R`): add `ShortcutHint`, `InlineShortcut`, or `ShortcutBadge` badge next to each button
    - Product list row Edit button: badge showing `E`
    - Product list row Delete button: badge showing `Supr`
    - Order list row print button: badge showing `P` (when available)
    - Operations list row Edit button: badge showing `E`
    - Pagination controls: add `,` / `.` badge using `InlineShortcut` pattern
    - Reuse existing shortcut badge components from `features/global/components/keyboard-shortcuts/`; do NOT create new badge components
  - [ ] 8.4 Profile avatar and banner — remove `comingSoon` and wire handlers (P2-4)
    - Remove `comingSoon: true` from both `A` (avatar) and `B` (banner) entries in `KEYBOARD_SHORTCUTS`
    - Verify that `onAvatar` and `onBanner` callbacks are properly wired in the profile page component
    - Add `A` and `B` entries to `profileMainShortcuts` hint array
    - Add `ShortcutBadge` or `WithShortcut` inline hint badges on the avatar and banner UI elements in the profile page, visible only when `hintMode === 'inline'`
  - [ ] 8.5 Order detail — print shortcut and status-conditional actions (P2-6)
    - Add `P` = print/download receipt to `OrderDetailKeyboardShortcutsProvider`
    - Resolve the `P` conflict between "pago" (Add Payment, registered in Task Group 4) and "print": use `Ctrl+P` for print or choose a non-conflicting mnemonic — document the decision as a comment in `keyboard-shortcuts.ts` and in the provider file
    - All four order detail action shortcuts must be status-conditional: each fires only when its corresponding action button is not disabled; implement via a `disabled` prop or derived boolean passed into the provider
    - Use `conditionText` field on the relevant `KEYBOARD_SHORTCUTS` entries to reflect the condition in the help modal
    - Update `orderDetailShortcuts` hint array with the print entry
  - [ ] 8.6 Store settings — Enter-to-save and tab order (P2-5)
    - For each of the six settings sections (G/C/O/Q/V/Z): register `useHotkeys('enter', ...)` to trigger the section's primary "Guardar" button when no input is focused and `modalDepth.get() === 0`
    - Alternatively, register `ctrl+s` as a universal save shortcut for all settings sections; add `{ keys: ['Ctrl+S'], label: 'Guardar' }` to `storeSettingsShortcuts` hint array
    - Tab order walk: remove `tabIndex` from non-interactive elements; add `tabIndex={0}` to interactive custom elements not natively reachable by Tab; confirm DOM order is left-to-right, top-to-bottom within each section using only Tailwind utilities and Radix UI's built-in focus management
  - [ ] 8.7 Tab order audit — POS-critical and admin list pages (P2-8)
    - POS page: Tab cycle must reach search bar → first cart item → checkout button without skips or focus traps; fix any broken links in the tab chain using `tabIndex` only where necessary
    - Checkout form dialog: Tab must cover all payment fields, mode selector, fulfillment toggle, and confirm button in document order
    - Product list page: Tab reaches "Crear producto" button → filter/search controls → list rows
    - Order list page: Tab reaches filter/search → list rows → pagination controls
    - Settings pages: Tab follows document order through each section's form fields with no orphaned focusable elements
    - All fixes applied using only Tailwind utilities and Radix UI patterns — no manual `tabIndex` hacks unless strictly necessary to include/exclude elements intentionally
  - [ ] 8.8 Final `KEYBOARD_SHORTCUTS` registry cleanup
    - Confirm every entry implemented in this spec has `comingSoon` removed
    - Confirm every entry NOT implemented in this spec retains `comingSoon: true`
    - Ensure all new i18n strings (aria-labels, sr-only text) follow existing `next-intl` patterns in the `shortcuts` and `global` namespaces
  - [ ] 8.9 Run the 3-5 tests written in 8.1

**Acceptance Criteria:**
- All 3-5 tests from 8.1 pass
- `resolveShortcuts()` returns the correct hint array for every URL path added in this spec
- Every new shortcut has a visible inline hint badge when `hintMode === 'inline'`
- Profile `A` and `B` shortcuts are fully active with inline hint badges
- Order detail print shortcut fires correctly and the `P` conflict is resolved and documented
- All status-conditional action shortcuts are inert when their action button is disabled
- Settings Enter-to-save works in all six sections
- Tab order in all audited flows cycles logically without skips or focus traps
- All new user-facing strings use `next-intl`; no hardcoded Spanish strings in JSX

---

## Execution Order

Recommended implementation sequence:

1. Task Group 1 — Universal Modal Shortcut Blocking (foundation for all other groups)
2. Task Group 2 — Shortcut Audit and Key Reassignment (must be done before adding new shortcuts to avoid re-doing work)
3. Task Group 3 — CheckoutSuccessOverlay dialog upgrade (depends on Task Group 1 pattern)
4. Task Group 4 — Order Detail action dialog shortcuts / P1 (depends on Task Group 1)
5. Task Group 5 — Multi-step form keyboard hook (depends on Task Group 1)
6. Task Group 6 — Focus-visible ring audit (depends on Task Groups 3, 4, 5 being stable)
7. Task Group 7 — List keyboard nav, in-row actions, pagination shortcuts (Phase 2, depends on all Phase 1 groups)
8. Task Group 8 — Inline hints, profile shortcuts, settings save, order detail print, tab order audit (Phase 2 finishing, depends on Task Group 7)

---

## Key Conventions to Follow Throughout

- All new code uses functions only; no classes.
- All component prop types go in `types/` files within the relevant feature; never inline in the component file.
- Components call actions, never services or data modules directly.
- All single-letter `useHotkeys` registrations use `enableOnFormTags: false` unless there is a documented deliberate exception (Enter and Esc use `enableOnFormTags: true` with explicit bail-out logic for `textarea`/`select`).
- Every shortcut handler checks `hintMode !== 'disabled'` (via `useKeyboardShortcutsStore`) before executing.
- Every shortcut handler checks `modalDepth.get() === 0` before executing, unless it is explicitly designed for modal-depth > 0 contexts.
- All user-facing strings (aria-labels, sr-only text, hint descriptions) use `next-intl` in the `shortcuts` or `global` namespace.
- Shortcut mnemonics are always in Spanish.
- No new keyboard library; only `react-hotkeys-hook` (`useHotkeys`).
- No custom CSS; all styling via Tailwind utilities and existing shadcn/ui / Radix UI patterns.
- `cn()` from `@/features/core/utils` for all conditional class combinations.
- Imports use `@/` prefix, not relative paths beyond one level.
