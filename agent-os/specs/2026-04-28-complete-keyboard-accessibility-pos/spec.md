# Specification: Complete Keyboard Accessibility for POS / In-Store Use

## Goal

Make every private-dashboard flow operable entirely by keyboard so a cashier or store owner never needs a mouse, covering infrastructure fixes in Phase 1 and full list/table/admin coverage in Phase 2.

## User Stories

- As a cashier, I want every dialog and form to block global nav shortcuts while open so that pressing N, D, or T inside a dialog never navigates away unexpectedly.
- As a store owner, I want keyboard shortcuts on list pages (products, orders, operations) so that I can browse, select, and act on rows without touching the mouse.
- As a keyboard-only operator, I want visible focus rings on every interactive element in POS-critical flows so that I always know where focus is on screen.

## Specific Requirements

**P1-1. Universal modal shortcut blocking via the global Dialog component**
- Call `useModalShortcutBlock()` directly inside the `DialogContent` component in `features/global/components/dialog/dialog.tsx` for all three render paths (default/desktop, `drawer-mobile`, `fullscreen-mobile`).
- This single integration point propagates automatically to every existing and future dialog in the app — no per-dialog manual placement required.
- Nested modals (stacked `DialogContent` mounts) are handled correctly because `modalDepth` is a plain increment/decrement counter that supports depth > 1.
- Sheets and drawers that do not use the global `DialogContent` wrapper must be individually audited; each must call `useModalShortcutBlock()` in their content component.

**P1-2. Shortcut audit and key reassignment**
- Audit every key in `KEYBOARD_SHORTCUTS` against two axes: (1) mnemonic fit — does the Spanish word for the action start with or strongly suggest the key? (2) ergonomic comfort — is the key reachable without awkward hand movement?
- Check for conflicts with browser/OS shortcuts (Ctrl+W, Ctrl+T, Ctrl+N, Ctrl+P, F5, etc.). Single-letter keys without modifiers are generally safe; document any that are not.
- `A` (global toggle) currently skips the profile page to avoid conflicting with `A` = avatar; after Phase 2 implements avatar, confirm this skip-path remains correct and is documented in `use-global-shortcuts.ts`.
- All changes are applied to a single source of truth: `KEYBOARD_SHORTCUTS` registry in `features/global/constants/keyboard-shortcuts.ts`, then cascaded to all affected hint arrays and hook files.
- `comingSoon` flag must be removed from any entry whose handler is implemented in this spec.

**P1-3. Order detail page — action dialog shortcuts**
- Extend `OrderDetailKeyboardShortcutsProvider` (currently handles only `Esc` and `C`) to open the three action dialogs: Add Payment, Dispatch, and Refund/Change Payment Method.
- Proposed mnemonics (confirm during audit): `P` = pago (Add Payment), `E` = enviar (Dispatch), `R` = reembolso (Refund) — chosen because these letters are unused in the current `orderDetailShortcuts` set and have strong Spanish mnemonic fit.
- Each shortcut must guard on `modalDepth.get() === 0` and `hintMode !== 'disabled'` before firing.
- The provider passes open-state setters down via props or receives callback props from the parent page; it must not import dialog components directly (components call actions, never services).
- Update `orderDetailShortcuts` hint array in `keyboard-shortcuts.ts` to include the three new entries.

**P1-4. CheckoutSuccessOverlay — proper dialog behavior**
- Replace the current raw `div` with `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` pointing to the sale-processed heading.
- Add an `aria-live="assertive"` region inside the overlay so screen readers announce the success message immediately on mount.
- Replace `useHotkeys('*', onClose)` with two specific hotkeys: `enter` and `space`, both with `{ enableOnFormTags: true }`.
- Keep the existing `AUTO_DISMISS_MS = 2000` timer unchanged.
- Call `modalDepth.push()` on mount and `modalDepth.pop()` on unmount (via `useEffect`) so global shortcuts are blocked during the window.
- Focus the overlay container div on mount using `useEffect` + a `ref` so keyboard users can dismiss without tabbing.
- All aria strings must use `next-intl` from the `global` namespace following existing patterns.

**P1-5. Multi-step form keyboard navigation — shared hook**
- Create `useMultiStepFormKeyboard` in `features/global/hooks/` with this signature: `({ step, totalSteps, isStepValid, onNext, onBack, onClose, disabled })`.
- `Enter` handler: fires when `modalDepth.get() === 0` (the form is the topmost layer); skips if `document.activeElement` is a `textarea` or `select`; calls `onNext()` on non-final steps, `onClose()` / submit on the final step.
- `Esc` handler: on `step === 1` calls `onClose()`; on `step > 1` calls `onBack()`.
- Both handlers use `enableOnFormTags: false` for single-letter triggers; `Enter` and `Esc` use `enableOnFormTags: true` because they must work from inside inputs but with the textarea/select bail-out.
- Consume this hook inside `CreateProductFormContent` (`features/products/components/create-form/`) and `CreateBranchFormContent` (`features/stores/components/create-branch-form/`), wiring `onNext` to `goToNextStep`, `onBack` to `goToPreviousStep`, and `onClose` to the dialog's `onOpenChange(false)`.
- Remove the two `comingSoon: true` registry entries for `productFormSubmit` and `branchFormSubmit` and update their hint arrays.

**P1-6. Focus-visible ring audit — POS-critical flows**
- Audit interactive elements (buttons, inputs, links, select triggers, dialog close buttons) in: POS/new-sale page, checkout form dialog, `CheckoutSuccessOverlay`, order detail page and its action dialogs, create product form, and create branch form.
- Elements missing visible focus styling must receive Tailwind `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` (or the equivalent already used by nearby shadcn/ui components in the codebase).
- Do not use `:focus` — use `:focus-visible` only (Tailwind `focus-visible:` prefix) so mouse clicks do not trigger the ring.
- Do not introduce custom CSS; rely on existing Tailwind utilities and the Radix UI / shadcn/ui patterns already present.
- Dialog close (`X`) buttons, `ShortcutsToggle`, and `ShortcutsHeaderBar` interactive elements are included in scope.

**P2-1. useListKeyboardNav shared hook**
- Create `useListKeyboardNav<T>({ items, onSelect, disabled })` in `features/global/hooks/`.
- Manages `selectedIndex` state; `ArrowUp` decrements, `ArrowDown` increments, clamped to valid range.
- Calls `onSelect(item, index)` whenever index changes.
- Calls `selectedRowRef.current?.scrollIntoView({ block: 'nearest' })` on index change.
- Selected row receives `ring-2 ring-primary` highlight — same pattern as POS search result highlight.
- Resets `selectedIndex` to `null` when `items` reference changes (filter/search applied).
- Guards on `modalDepth.get() === 0` and `disabled` (hooked to `hintMode !== 'disabled'`).
- Consumes `enableOnFormTags: false`; `ArrowUp`/`ArrowDown` use `enableOnFormTags: true` because they do not conflict with text editing.

**P2-2. In-row action shortcuts per list type**
- Product list: `Enter` / `E` open the Edit Product dialog for the selected row; `Supr` (Delete key) opens the Delete confirmation dialog.
- Order list: `Enter` navigates to the order detail page; `P` triggers print/download receipt (only when the action is available for that order status — guard via disabled state).
- Operations — branches, employees, suppliers: `Enter` / `E` open the Edit dialog for the selected row.
- Operations — purchase orders: `Enter` navigates to the purchase order detail.
- All in-row actions guard on `selectedIndex !== null`, `modalDepth.get() === 0`, and `hintMode !== 'disabled'`.
- Register these via `useHotkeys` inside each list-page client component or a dedicated keyboard provider component per list, following the same pattern as `OrderDetailKeyboardShortcutsProvider`.

**P2-3. Pagination shortcuts**
- Register `,` (comma) = previous page and `.` (period) = next page using `useHotkeys` in each paginated list view.
- Keys fire only when `modalDepth.get() === 0`, `hintMode !== 'disabled'`, and the paginator is rendered (i.e. `totalPages > 1`).
- Wire to the existing pagination state from `usePaginationParams` (already in `features/global/hooks/use-pagination-params.ts`).
- Add `{ keys: [',', '.'], label: 'Páginas' }` to `productListShortcuts`, `orderListShortcuts`, and `operationsSubListShortcuts` hint arrays (new arrays to be added in `keyboard-shortcuts.ts`).

**P2-4. Profile avatar and banner — implement handlers**
- Remove `comingSoon: true` from both the `A` (avatar) and `B` (banner) entries in `KEYBOARD_SHORTCUTS`.
- The handlers in `useKeyboardShortcuts` already exist but are guarded by the `comingSoon` skip; removing the flag is sufficient to activate them — verify the `onAvatar` and `onBanner` callbacks are wired in the profile page.
- Add `A` and `B` entries to `profileMainShortcuts` hint array.
- Inline hint badges (`ShortcutBadge` or `WithShortcut`) must appear on the avatar and banner UI elements in `hintMode === 'inline'`.

**P2-5. Store settings — Enter-to-save and tab order**
- In each of the six settings sections (G/C/O/Q/V/Z), the primary "Save" / "Guardar" button must be reachable by `Enter` when no form input is focused, implemented as a `useHotkeys('enter', ...)` guard checking `modalDepth.get() === 0`.
- Alternatively, support `Ctrl+S` as a universal save shortcut for settings sections — add it to `storeSettingsShortcuts` hint array.
- Perform a tab-order walk: remove `tabIndex` from non-interactive elements; add `tabIndex={0}` to interactive elements not reachable by Tab; ensure DOM order is left-to-right, top-to-bottom within each section.

**P2-6. Order detail — print shortcut and status-conditional actions**
- Add `P` = print/download receipt to `OrderDetailKeyboardShortcutsProvider` when the print action is available (not disabled).
- All action shortcuts (`P` for Add Payment from P1, `E` for Dispatch, `R` for Refund, `P` for Print) must be disabled when their corresponding action button is disabled (status-conditional). Use `conditionText` in registry entries to reflect this.
- Note: `P` = Add Payment (pago) and `P` = Print conflict — resolve by using `Ctrl+P` for print or choosing a non-conflicting mnemonic during the audit; document the decision.

**P2-7. Inline hint completeness audit**
- In `hintMode === 'inline'`, every button and action element added in P1 and P2 must display a `ShortcutHint`, `InlineShortcut`, or `ShortcutBadge` badge.
- Add new hint arrays to `keyboard-shortcuts.ts`: `productListShortcuts`, `orderListShortcuts`, `operationsSubListShortcuts`.
- Extend `resolveShortcuts()` in `ShortcutsHeaderBar` to return the correct array for the product list, order list, and operations sub-list URL paths.
- Update `orderDetailShortcuts` with all P1 action keys plus the print shortcut.
- Update `profileMainShortcuts` to include `A` = avatar and `B` = portada.

**P2-8. Tab order audit**
- POS page: Tab cycle must reach search bar → first cart item → checkout button without skips or focus traps.
- Checkout form dialog: Tab must cover all payment fields, mode selector, fulfillment toggle, and confirm button in document order.
- Product list page: Tab reaches "Crear producto" button, filter/search controls, then list rows.
- Order list page: Tab reaches filter/search, list rows, pagination controls.
- Settings pages: Tab follows document order through each section's fields with no orphaned focusable elements.
- Fixes applied using only Tailwind utilities and Radix UI's built-in focus management — no manual `tabIndex` hacks except to include/exclude elements intentionally.

## Visual Design

No visual assets were provided.

## Existing Code to Leverage

**`features/global/components/dialog/dialog.tsx` — global Dialog wrapper**
- Three render paths (default, `drawer-mobile`, `fullscreen-mobile`) in `DialogContent`; adding `useModalShortcutBlock()` once inside this component covers all app dialogs automatically.
- Already uses `React.forwardRef` and spreads props cleanly — the hook call fits after the existing `useDialogContext()` and `useTranslations()` calls.

**`features/global/hooks/use-modal-shortcut-block.ts` + `features/global/stores/modal-depth.ts`**
- `modalDepth.push()` / `modalDepth.pop()` pattern via `useEffect` is already established; new consumers (`CheckoutSuccessOverlay`, `useMultiStepFormKeyboard`) must follow the same `useEffect` pattern, not call push/pop directly outside effects.

**`features/global/hooks/use-multi-step-form.ts` and `features/global/factories/create-multi-step-form-provider.tsx`**
- Expose `step`, `totalSteps`, `goToNextStep`, `goToPreviousStep`, and `isStepValid` — these are exactly the inputs `useMultiStepFormKeyboard` needs; consume the form context inside the new hook rather than duplicating state.

**`features/sales/components/order-detail/order-detail-keyboard-shortcuts-provider.tsx`**
- Established pattern for a null-rendering client component that owns hotkey registrations for a page; the three new order detail action shortcuts follow this exact pattern — extend the existing file rather than creating a new provider.

**`features/global/constants/keyboard-shortcuts.ts` + `features/global/components/keyboard-shortcuts/shortcuts-header-bar.tsx`**
- Single source of truth for all hint arrays and the `resolveShortcuts()` routing function; every new context (product list, order list, operations sub-list) requires: (1) a new exported hint array, (2) a new `case` in `resolveShortcuts()`, (3) updated `KEYBOARD_SHORTCUTS` registry entries.

## Out of Scope

- Public storefront keyboard navigation (any route not behind private auth).
- Mobile / touch-only flows including the fullscreen-mobile POS path.
- WCAG full compliance audit or accessibility certification.
- Email and notification settings keyboard handling.
- Public profile page with customer reviews or comments.
- Keyboard drag-and-drop or reordering of list items.
- Bulk / multi-select operations by keyboard.
- Any Ctrl+letter shortcut that could conflict with browser tab management (Ctrl+W, Ctrl+T, Ctrl+N) — stick to plain single-letter shortcuts or safe modifier combos like Ctrl+S.
- New keyboard library installation — only `react-hotkeys-hook` (`useHotkeys`) is used.
- Class-based components — all new code must use functions only, with prop types in `types/` files.
