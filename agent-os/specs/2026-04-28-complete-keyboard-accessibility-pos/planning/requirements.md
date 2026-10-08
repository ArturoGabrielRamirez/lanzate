# Spec Requirements: Complete Keyboard Accessibility for POS / In-Store Use

## Initial Description

The goal is that the app can be operated entirely by keyboard in a physical store environment (no mouse needed). We already have global nav shortcuts, POS search/cart shortcuts, profile shortcuts, and store shortcuts implemented in the current branch. What's likely missing: detail pages that open modals or sub-pages without keyboard entry/exit, any forms that can't be submitted/cancelled by keyboard, focus traps in dialogs, and possibly a "keyboard-only mode" indicator or tab-order audit.

---

## Requirements Discussion

### First Round Questions

**Q1:** Should modal shortcut blocking (via `useModalShortcutBlock` / `modalDepth`) be applied to ALL modals app-wide, or only to the ones directly used in POS flows? Should the pattern be reusable — e.g., a HOC, wrapper component, or auto-registering hook — rather than manually placing `useModalShortcutBlock()` in every dialog content component?

**Answer:** Block in ALL modals. The behavior should be consistent everywhere — it would be frustrating if it worked differently. The solution should be reusable (not copy-paste divs everywhere). A pattern like a HOC, wrapper component, or a hook that auto-registers with `modalDepth` would be ideal.

**Q2:** On the order detail page there are action dialogs (Add Payment, Dispatch, Refund/Change Payment Method, etc.). Should letter shortcuts be added to open these dialogs directly from the detail page, the same way `C` copies the reference and `Esc` goes back?

**Answer:** Yes, add letter shortcuts to open the action dialogs (Add Payment, Dispatch, Refund, etc.) from the order detail page.

**Q3:** Keyboard shortcuts in the current implementation are explicitly desktop-only. Should mobile/tablet (touch-only) be out of scope for this spec entirely, including the fullscreen mobile POS path?

**Answer:** Correct — mobile/tablet is touch-only, no keyboard shortcuts needed there. Fullscreen-mobile path is out of scope for keyboard accessibility.

**Q4:** The checkout success overlay (`CheckoutSuccessOverlay`) currently uses `useHotkeys('*', onClose)` (any key dismisses it) and auto-dismisses after 2000ms. Should it be converted to behave as a proper dialog — blocking shortcuts while visible, announcing success clearly (aria-live), and allowing keyboard dismissal via Enter or Space only (not any key)?

**Answer:** Best UX for a cashier. The overlay should behave like a proper dialog: block shortcuts while visible, announce success clearly, allow keyboard dismissal (Enter or Space). The auto-dismiss timer can stay but the operator should be able to skip it with a keypress.

**Q5:** Many UI components suppress the browser's default focus ring (the visible outline when an element is focused with Tab). For a keyboard-only cashier, this ring is essential to know "where am I on the screen". Should this spec include ensuring visible focus rings (`focus-visible` rings) exist on all interactive elements in POS-critical flows?

**Answer (user asked for clarification):** User did not initially understand the term. After explanation: the user should clarify if this is important for their cashiers. Based on the broader answer ("use focus selector (Tab/focus-visible rings) where possible") the user confirmed this is in scope — focus-visible rings should be audited and ensured on POS-critical interactive elements.

**Q6:** For multi-step forms (create product — 5 steps; create branch — 4 steps), what should Enter and Esc do? Options include: Enter advances to the next step when the current step is valid (except in textarea/select), Esc goes back one step from step 2+, and Esc on step 1 closes the dialog.

**Answer:** User asked for a recommendation. Recommended and accepted approach: Enter advances the step when valid (except in textarea/select fields), Esc goes back one step from step 2 onward, Esc on step 1 closes the dialog entirely. This mirrors common desktop application conventions and is the most comfortable pattern for a cashier or store owner filling out a sequential form.

**Q7:** Please confirm what is explicitly out of scope: public storefront keyboard navigation, mobile-only flows, WCAG full audit/compliance certification, email/notification settings, public profile with customer reviews/comments.

**Answer:** Confirmed out of scope: public storefront, mobile-only flows, WCAG full audit, email/notification settings. Public profile with reviews/comments is a future consideration. The spec should cover everything a worker or owner needs to do from the keyboard without conflicting with browser/OS native shortcuts.

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Global keyboard shortcuts infrastructure — Path: `features/global/components/keyboard-shortcuts/`
- Feature: `useKeyboardShortcuts` hook (page-level shortcut registration) — Path: `features/global/hooks/use-keyboard-shortcuts.ts`
- Feature: `useGlobalShortcuts` hook (always-on nav shortcuts) — Path: `features/global/hooks/use-global-shortcuts.ts`
- Feature: `useModalShortcutBlock` hook (modal depth tracking) — Path: `features/global/hooks/use-modal-shortcut-block.ts`
- Feature: `modalDepth` store (module-level counter) — Path: `features/global/stores/modal-depth.ts`
- Feature: `KeyboardShortcutsStore` (Zustand, persisted `hintMode`) — Path: `features/global/stores/keyboard-shortcuts-store.ts`
- Feature: `KEYBOARD_SHORTCUTS` registry + `CATEGORY_LABEL` + all status-bar hint arrays — Path: `features/global/constants/keyboard-shortcuts.ts`
- Feature: All shortcut UI components (ShortcutHint, ShortcutsStatusBar, ShortcutsHeaderBar, etc.) — Path: `features/global/components/keyboard-shortcuts/`
- Feature: Global `Dialog` wrapper component (handles desktop/drawer-mobile/fullscreen-mobile variants) — Path: `features/global/components/dialog/dialog.tsx`
- Feature: `CheckoutSuccessOverlay` (to be upgraded) — Path: `features/sales/components/checkout-success-overlay.tsx`
- Feature: Order detail keyboard shortcuts provider — Path: `features/sales/components/order-detail/order-detail-keyboard-shortcuts-provider.tsx`
- Feature: Order detail action dialogs (Add Payment, Dispatch, Change Payment Method) — Path: `features/sales/components/order-detail/`
- Feature: `createMultiStepFormProvider` factory — Path: `features/global/factories/create-multi-step-form-provider.tsx`
- Feature: Create Product multi-step form — Path: `features/products/components/create-form/`
- Feature: Create Branch multi-step form — Path: `features/stores/components/create-branch-form/`
- Feature: Global `Stepper` component — Path: `features/global/components/stepper/`

---

### Follow-up Questions

No follow-up questions were needed. All ambiguities were resolved through Q5 clarification and Q6 recommendation acceptance.

---

## Visual Assets

### Files Provided

No visual assets provided.

### Visual Insights

No visual assets to analyze.

---

## Requirements Summary

### Functional Requirements

**1. Universal modal shortcut blocking (reusable pattern)**
- Every dialog, sheet, and drawer in the app must block global navigation shortcuts (N, D, T, P, H, A, I, Y, etc.) while open.
- The current `useModalShortcutBlock` hook is the correct mechanism; the gap is that it is not consistently applied to every modal in the codebase.
- The solution must be a reusable pattern (wrapper component, HOC, or enhanced hook) so that adding it once to the base `Dialog` / `DialogContent` component propagates to all usages automatically, rather than requiring manual placement in every individual dialog content component.
- The pattern must correctly handle nested modals (stacked depth > 1).

**2. Shortcut audit and key reassignment**
- Conduct a full audit of every key currently assigned to every shortcut across all categories (global, pos, store, profile, dashboard).
- Evaluate each key assignment on two axes:
  - Mnemonic fit: Does the letter relate to the Spanish word for the action? (e.g., "C" for "Cobrar" is good; ambiguous assignments should be reconsidered.)
  - Ergonomic comfort: Are the keys comfortable to reach in a typical keyboard layout? Are frequently used actions on easy-to-reach keys?
- Identify conflicts with browser/OS native shortcuts (e.g., Ctrl+W closes tab, Ctrl+T opens tab — single letters are generally safe but must be checked in context).
- Propose and document any reassignments with rationale.
- Update `KEYBOARD_SHORTCUTS` registry, all status-bar hint arrays, and `useKeyboardShortcuts` / `useGlobalShortcuts` implementations accordingly.

**3. Order detail page — action dialog shortcuts**
- Extend `OrderDetailKeyboardShortcutsProvider` (currently only handles Esc + C) to include letter shortcuts for opening the action dialogs available on the order detail page:
  - Add Payment dialog
  - Dispatch dialog
  - Refund / Change Payment Method dialog
  - Any other action dialogs present on that page
- Keys must be chosen with the same mnemonic/ergonomic criteria as the audit.
- Shortcuts must only fire when no dialog is currently open (respect `modalDepth`).
- The `orderDetailShortcuts` hint array in `keyboard-shortcuts.ts` must be updated to reflect the new keys.

**4. Checkout success overlay — proper dialog behavior**
- Convert `CheckoutSuccessOverlay` from a raw div with `useHotkeys('*', onClose)` into a proper accessible overlay:
  - Use `role="dialog"` with `aria-modal="true"` and an `aria-label` (or `aria-labelledby`).
  - Add an `aria-live="assertive"` region so the success message is announced to screen readers immediately on mount.
  - Replace `useHotkeys('*', onClose)` with specific dismissal keys: Enter and Space only.
  - Keep the existing auto-dismiss timer (2000ms).
  - Increment `modalDepth` while the overlay is visible so all global shortcuts are blocked during that window.
  - Focus the overlay container on mount so keyboard users can dismiss immediately without tabbing.

**5. Multi-step form keyboard navigation — Enter / Esc behavior**
- Applies to: Create Product form (`features/products/components/create-form/`) and Create Branch form (`features/stores/components/create-branch-form/`).
- Enter key behavior:
  - Advances to the next step when the current step is valid.
  - Does NOT fire when the focused element is a `textarea` or `select` (native Enter behavior must be preserved there).
  - On the final step, Enter submits the form.
- Esc key behavior:
  - On step 1: closes the dialog entirely (equivalent to clicking Cancel/X).
  - On steps 2 and beyond: goes back one step (equivalent to clicking the back/previous button).
- Implementation should use a shared hook or utility (e.g., `useMultiStepFormKeyboard`) to avoid duplicating the logic in both forms.
- The hook must be aware of the current step number, total steps, and whether the currently focused element is an exempted tag.

**6. Focus-visible rings on POS-critical interactive elements**
- Audit all interactive elements (buttons, inputs, links, select triggers, dialog close buttons) within POS-critical flows for visible `focus-visible` styling.
- POS-critical flows include: the POS/new-sale page, the checkout form dialog, the checkout success overlay, the order detail page and its action dialogs, and the create product / create branch forms.
- Elements that suppress focus rings must be given appropriate `focus-visible:ring` Tailwind classes (or equivalent) so keyboard users always know where focus is.
- Do not apply visible focus rings to mouse-only interactions; use the `:focus-visible` pseudo-class (via Tailwind's `focus-visible:` prefix) to preserve clean mouse UX.
- Reuse existing shadcn/ui and Tailwind conventions already present in the codebase rather than introducing new CSS approaches.

---

### Reusability Opportunities

- The modal shortcut blocking pattern should be integrated directly into the global `Dialog` / `DialogContent` component (`features/global/components/dialog/dialog.tsx`) so it is automatically inherited by every dialog in the app.
- The multi-step form keyboard hook (`useMultiStepFormKeyboard`) should live in `features/global/hooks/` and be consumed by both the product and branch form providers/content components.
- The shortcut audit results should be a single source-of-truth update to `features/global/constants/keyboard-shortcuts.ts`, with cascading updates to the hook files and status-bar hint arrays.

---

### Scope Boundaries

**In Scope:**
- Universal modal shortcut blocking via a reusable pattern integrated into the global Dialog component.
- Full shortcut key audit: mnemonic fit, ergonomic comfort, browser/OS conflict check, and reassignment of any poorly chosen keys.
- Order detail page: letter shortcuts to open action dialogs (Add Payment, Dispatch, Refund/Change Method).
- Checkout success overlay: proper dialog role, aria-live announcement, Enter/Space dismissal, modalDepth integration.
- Multi-step form keyboard navigation: Enter advances step / submits, Esc goes back one step or closes on step 1 — for Create Product and Create Branch forms.
- Focus-visible ring audit and fixes on POS-critical interactive elements.
- Updates to the `KEYBOARD_SHORTCUTS` registry, status-bar hint arrays, and help modal as a result of any of the above changes.

**Out of Scope:**
- Public storefront keyboard navigation.
- Mobile / touch-only flows (including fullscreen-mobile POS path).
- WCAG full compliance audit or accessibility certification.
- Email and notification settings keyboard handling.
- Public profile page with customer reviews/comments (future consideration).
- Any feature not reachable by a worker or owner in the private dashboard.

---

### Technical Considerations

- Library already in use: `react-hotkeys-hook` (via `useHotkeys`). No new keyboard library should be introduced.
- State management: `modalDepth` is a plain module-level counter (not Zustand) — this is intentional for synchronous access inside hotkey handlers; the reusable modal blocking pattern must integrate with this existing counter.
- All components must follow the existing pattern: functions only, no classes; prop types in `types/` files, not inline; components call actions, not services/data directly.
- Focus management: use the `focus-visible:` Tailwind prefix and Radix UI's built-in focus management (which `shadcn/ui` inherits) rather than manual `tabIndex` hacks.
- Shortcut keys: all single-letter shortcuts use `enableOnFormTags: false` (form inputs are excluded) unless there is a deliberate exception (like Alt+B for search focus). This rule must be respected for all new shortcuts added in this spec.
- The `hintMode === 'disabled'` check from `useKeyboardShortcutsStore` must be respected in every new shortcut handler added — shortcuts must be a no-op when the user has disabled them.
- i18n: all new user-facing strings (aria-labels, sr-only text, help modal descriptions) must follow the existing `next-intl` pattern using the `shortcuts` and `global` namespaces.
- Shortcut mnemonics are always in Spanish (the app's primary language), consistent with the existing registry convention.

---

## Phase 2 — Complete Coverage: Lists, Tables, Admin Sections & Inline Hints

> Phase 1 fixes the infrastructure and audits existing keys. Phase 2 extends keyboard coverage to every page, list, and actionable element so a worker or owner never needs a mouse — including inline hint badges and header-bar context hints for everything new.

---

### P2-1. List / Table Row Navigation (universal pattern)

Every paginated or scrollable list of items in the app must support keyboard row navigation. Applies to:

- **Product list** (`/stores/[sub]/products`) — list of products
- **Order list** (`/stores/[sub]/orders`) — list of orders
- **Operations sub-lists** — branches, employees, suppliers, purchase orders
- **Stores dashboard list** (`/stores`) — for stores beyond position 5 (1-5 keys already cover the first five)

**Shared behavior:**
- `↑` / `↓` — move selection up / down one row.
- Selected row gets `ring-2 ring-primary` highlight (same pattern as POS cart and search results).
- Selection resets when list data changes or a filter is applied.
- A shared hook `useListKeyboardNav({ items, onSelect })` in `features/global/hooks/` encapsulates this logic — not duplicated per page.
- `scrollIntoView` on selection change keeps the selected row visible.

---

### P2-2. In-Row Actions for Selected Item

When a row is keyboard-selected, letter shortcuts trigger primary actions. Must respect `modalDepth === 0` and `hintMode !== 'disabled'`.

**Product list — selected row:**
- `Enter` — open edit form (same as clicking the row)
- `E` — open Edit Product dialog
- `Supr` — open Delete Product confirmation

**Order list — selected row:**
- `Enter` — navigate to order detail page
- `P` — print / download receipt (when available for that order status)

**Operations — branches — selected row:**
- `Enter` / `E` — open Edit Branch dialog

**Operations — employees — selected row:**
- `Enter` / `E` — open Edit Employee dialog

**Operations — suppliers — selected row:**
- `Enter` / `E` — open Edit Supplier dialog

**Operations — purchase orders — selected row:**
- `Enter` — view purchase order detail

---

### P2-3. Pagination Keyboard Navigation

Any view with a paginator must support keyboard page-turning.

- `,` (comma) — previous page (mnemonic: visual `<` without Shift)
- `.` (period) — next page (mnemonic: visual `>` without Shift)
- Rationale: adjacent keys, easy to reach, unused by any existing shortcut, visually suggest left/right direction.
- Only fire when `modalDepth === 0`, `hintMode !== 'disabled'`, and a paginator exists in the current view.
- Applies to: product list, order list, operations sub-lists, purchase order list.
- Add `{ keys: [',', '.'], label: 'Páginas' }` to the status-bar hint arrays for each affected context.

---

### P2-4. Profile — Avatar & Cover Photo (comingSoon → implemented)

Already in `KEYBOARD_SHORTCUTS` as `comingSoon: true`. Phase 2 implements them:

- `A` — open avatar upload dialog (tab 1 of profile)
- `B` — open cover photo / banner upload dialog (tab 1 of profile)

Remove `comingSoon` flag from both registry entries. Inline hint badges for `A` and `B` must appear on the avatar and banner UI elements in inline mode.

---

### P2-5. Store Settings — Enter-to-Save & Tab Order

The 6 settings sections (G/C/O/Q/V/Z already registered) need two fixes, no new letter shortcuts:

- The primary "Save" CTA in each section is reachable by `Enter` when no input is focused (or by `Ctrl+S` as a universal save pattern).
- Tab order within each section is logical (DOM order: left-to-right, top-to-bottom). Non-interactive elements in the tab order are removed; interactive elements not reachable by Tab are given `tabIndex={0}`.

---

### P2-6. Order Detail — Additional Action Shortcuts (extends Phase 1)

Phase 1 adds Add Payment, Dispatch, Refund. Phase 2 extends:

- `P` — print / download receipt (if a print action exists on the order detail page)
- Status-conditional shortcuts: keys fire only when the corresponding action button is not disabled. Registry entries use `conditionText` to reflect the condition.

---

### P2-7. Inline Hint Completeness Audit

In `hintMode === 'inline'`, every interactive element with a shortcut must show a `ShortcutHint` or `InlineShortcut` badge.

Phase 2 ensures this for all shortcuts new in Phase 1 and Phase 2:
- New action buttons (row Edit, Delete, pagination) carry `shortcutKey` prop or `<InlineShortcut>` in inline mode.
- `resolveShortcuts()` in `ShortcutsHeaderBar` gains entries for every new context.

New hint arrays to add to `keyboard-shortcuts.ts`:
- `productListShortcuts` — ↑↓ navegar, E=editar, Supr=eliminar, C=crear, `,`/`.`=páginas
- `orderListShortcuts` — ↑↓ navegar, Enter=ver detalle, P=imprimir, `,`/`.`=páginas
- `operationsSubListShortcuts` — ↑↓ navegar, Enter/E=editar, B=agregar, `,`/`.`=páginas
- Update `orderDetailShortcuts` with Phase 1 action keys + P=imprimir
- Update `profileMainShortcuts` — remove comingSoon flag from A and B entries

---

### P2-8. Tab Order Audit

Full Tab key walkthrough of:
- **POS page** — Tab cycles: search bar → cart items → checkout button, no skips or traps.
- **Checkout form dialog** — Tab covers all payment fields, mode selector, fulfillment toggle, confirm button in order.
- **Product list page** — Tab reaches: "Create product" button, filter/search controls, list rows.
- **Order list page** — Tab reaches: filter/search, list rows, pagination controls.
- **Settings pages** — Tab follows document order through each section's form fields.

---

### Phase 2 — Scope Boundaries

**In Scope:**
- `useListKeyboardNav` shared hook + integration in product, order, and operations lists.
- In-row action shortcuts for each list type.
- Pagination shortcuts (`,` / `.`) for all paginated views.
- Profile avatar and banner — remove comingSoon, implement handlers.
- Tab order audit and corrections for POS-critical and admin list pages.
- Inline hint badge completeness for all shortcuts (new and existing).
- Header-bar context hint arrays for all new contexts.
- Store settings Enter-to-save and Tab order within sections.
- Order detail — print shortcut and status-conditional action shortcuts.

**Out of Scope:**
- Same exclusions as Phase 1 (public storefront, mobile, WCAG full audit, email/notifications).
- Keyboard drag-and-drop / reordering of list items (future).
- Bulk / multi-select operations by keyboard (future).
- Public profile / customer review pages (future consideration).
