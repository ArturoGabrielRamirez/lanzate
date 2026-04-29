# Tasks: Shortcuts Audit & Detail Pages Coverage

---

## Group 1: Fix Broken Sidebar Wiring

### Task 1.1 — Wire profile avatar shortcut listener
- **Investigation first:** find which component owns the avatar upload trigger in the profile main page (look for an avatar upload button/dialog trigger in `features/profile/components/`)
- Add `useEffect` in that component listening for `shortcuts:profile:avatar` CustomEvent → call `triggerRef.current?.click()` or equivalent to open the upload dialog
- Cleanup: remove listener on unmount
- Verify the shortcut works: pressing `A` on profile tab 1 must open the avatar upload UI

### Task 1.2 — Wire profile banner shortcut listener
- Same investigation: find the cover photo / banner upload trigger in the profile main page
- Add `useEffect` listening for `shortcuts:profile:banner` → open the banner upload dialog
- Cleanup on unmount

### Task 1.3 — Add shortcut props to store settings sub-nav (Level 3)
- **File:** `features/stores/constants/store-admin-sidebar.constants.tsx`
- In `getSubNavButtons`, `case 'settings'`: add `shortcut` props to all 6 items:
  - General → `shortcut: ['1']`
  - Payments → `shortcut: ['2']`
  - POS → `shortcut: ['3']`
  - Alerts → `shortcut: ['4']`
  - Appearance → `shortcut: ['5']`
  - Danger → `shortcut: ['6']`

### Task 1.4 — Wire store settings keyboard routes 2-6
- **File:** `features/stores/components/store-keyboard-shortcuts-provider.tsx`
- Locate the `routes` map — currently `routes[1][1]` maps only to `/settings/danger`
- Expand to all 6 settings sub-pages using `STORE_SETTINGS_SECTIONS` constants:
  - `routes[1][1]` → `settings/${STORE_SETTINGS_SECTIONS.GENERAL}`
  - `routes[1][2]` → `settings/${STORE_SETTINGS_SECTIONS.PAYMENTS}`
  - `routes[1][3]` → `settings/${STORE_SETTINGS_SECTIONS.POS}`
  - `routes[1][4]` → `settings/${STORE_SETTINGS_SECTIONS.ALERTS}`
  - `routes[1][5]` → `settings/${STORE_SETTINGS_SECTIONS.APPEARANCE}`
  - `routes[1][6]` → `settings/${STORE_SETTINGS_SECTIONS.DANGER}`
- Pressing `J` then `1`-`6` (or `1`-`6` while in the settings tab) must navigate to the correct sub-page

---

## Group 1b: Fix Alt+key Handlers in Checkout

### Task 1.5 — Replace Alt+1-5 with plain 1-5 in checkout form
- **File:** `features/sales/components/checkout-form/pos-checkout-form-content.tsx`
- Locate `useHotkeys('alt+1', ...)` through `useHotkeys('alt+5', ...)` (mode switching)
- Change each to `useHotkeys('1', ...)` through `useHotkeys('5', ...)` with `enableOnFormTags: false`
- Verify these don't conflict with anything else active while the checkout dialog is open

### Task 1.6 — Remove Alt+Enter, keep + for add payment row
- **File:** `features/sales/components/checkout-form/steps/checkout-single-step.tsx`
- Locate `useHotkeys('alt+enter', ...)` for adding a payment row
- Remove it entirely — `+` / `=` already registers the same action and is less likely to conflict with browser or OS shortcuts
- Confirm the `+` handler is still present and working

---

## Group 2: Status Bar Hints — POS Gaps

All changes in `features/global/constants/keyboard-shortcuts.ts` in the `ShortcutEntry[]` arrays.

### Task 2.1 — Fill `idleShortcuts` gaps
- Add `{ keys: ['Q'], label: 'Tienda' }`
- Add `{ keys: ['W'], label: 'Sucursal' }`

### Task 2.2 — Fill `cartShortcuts` gaps
- Add `{ keys: ['Q'], label: 'Tienda' }`
- Add `{ keys: ['W'], label: 'Sucursal' }`
- Add `{ keys: ['B'], label: 'Buscar' }`

### Task 2.3 — Fill `searchShortcuts` gaps
- Add or merge `↑`, `←`, `→` directions into the navigation hint (currently only `↓` is shown)
- Result should be a single entry like `{ keys: ['↑', '↓', '←', '→'], label: 'Navegar' }` or two entries `{ keys: ['↑', '↓'], label: 'Navegar' }` + `{ keys: ['←', '→'], label: 'Navegar grilla' }`

### Task 2.4 — Fill `checkoutShortcuts` gaps
- Add `{ keys: ['1-5'], label: 'Modo' }` (plain keys, no Alt)
- Add `{ keys: ['D'], label: 'Dirección' }`
- Add `{ keys: ['↑', '↓', '←', '→'], label: 'Navegar pagos' }`
- Do NOT add Alt+Enter — that handler is being removed in Task 1.6

---

## Group 3: Help Modal Registry Gaps

All changes in `KEYBOARD_SHORTCUTS[]` in `features/global/constants/keyboard-shortcuts.ts`.

### Task 3.1 — Add missing checkout registry entries
Add `ShortcutDefinition` entries (category `pos`):
- `{ keys: ['U'], label: ..., description: 'shortcuts.pos.checkoutCustomer', category: 'pos', conditionText: 'checkout abierto' }`
- `{ keys: ['D'], label: ..., description: 'shortcuts.pos.checkoutAddress', category: 'pos', conditionText: 'checkout abierto' }`
- `{ keys: ['1-5'], label: ..., description: 'shortcuts.pos.checkoutModeSwitch', category: 'pos', conditionText: 'checkout abierto' }` — plain keys, no Alt
- `{ keys: ['C'], label: ..., description: 'shortcuts.pos.checkoutPaymentFocus', category: 'pos', conditionText: 'checkout abierto' }` — disambiguate from the existing cart `C` entry using `conditionText`

### Task 3.2 — Add i18n keys
- **Files:** `messages/es.json` and `messages/en.json`
- Add keys under `shortcuts.pos.*` for each new entry in Task 3.1
- Follow existing naming pattern in the messages files

---

## Group 4: Order Detail Shortcuts

### Task 4.1 — Identify order detail component structure
- Read `features/sales/components/order-detail/` to understand what actions are available (edit, cancel, payment actions, back navigation)
- Identify whether order detail is rendered as a page, drawer, or dialog — this affects how `Esc` should behave

### Task 4.2 — Register order detail shortcut handlers
- In the order detail component (or a new `OrderDetailKeyboardShortcutsProvider` if isolated):
  - `Esc` → back to orders list or close the detail (depending on render mode)
  - `E` → trigger edit mode if an edit action exists
  - `C` → copy order number/reference to clipboard
- Use `useHotkeys` with `enableOnFormTags: false`
- These should only be active when the order detail is mounted

### Task 4.3 — Add `orderDetailShortcuts` to status bar
- **File:** `features/global/constants/keyboard-shortcuts.ts`
- Add `export const orderDetailShortcuts: ShortcutEntry[] = [...]` with the three hints

### Task 4.4 — Wire status bar context detection
- **File:** `features/global/components/keyboard-shortcuts/global-shortcuts-status-bar.tsx`
- In `resolveShortcuts()`, add detection for the order detail pathname pattern: store route where the segment after `orders/` is a non-empty string (order ID)
- Map to `orderDetailShortcuts`

### Task 4.5 — Add registry entries for order detail
- **File:** `features/global/constants/keyboard-shortcuts.ts`
- Add `ShortcutDefinition` entries (new category `orderDetail` or reuse `store`):
  - `Esc` → back/close
  - `E` → edit (only if action exists, otherwise `comingSoon: true`)
  - `C` → copy reference

---

## Group 5: Product Edit Form Shortcuts

### Task 5.1 — Scan create/edit product form
- Read `features/products/components/create-form/` fully
- Identify: does the form already handle Enter (submit) and Esc (close)? How is the dialog triggered and closed?
- Note the form structure: is it a single step or multi-step?

### Task 5.2 — Add Enter and Esc to product form
- In the product create/edit form component:
  - `Esc` → close the dialog (if not already handled by DialogContent's default behavior — check if it's overridden)
  - `Enter` → submit the form, only when no textarea or contenteditable is focused; use `enableOnFormTags: ['INPUT', 'SELECT']`
- If the form is multi-step, `Enter` should advance the step, not submit, until the last step

### Task 5.3 — Add comingSoon registry entries for product form
- Add `ShortcutDefinition` entries with `comingSoon: true` for richer shortcuts planned for `feature/shortcuts-forms`:
  - Field focus shortcuts (e.g., N=name, P=price, S=stock)
  - Image upload trigger
  - Variant navigation

---

## Group 6: Form Coverage Scan

### Task 6.1 — Scan create-branch form
- **Files:** `features/stores/components/create-branch-form/`
- Check if Enter/Esc are handled
- If not: add `comingSoon: true` entries to `KEYBOARD_SHORTCUTS[]` for Enter (guardar) and Esc (cancelar) with category `store`
- Do NOT add actual handlers — only registry entries

### Task 6.2 — Scan edit-branch form
- Find the edit-branch form component (likely `features/stores/components/edit-branch/` or similar)
- Same scan as Task 6.1 — comingSoon registry entries only

### Task 6.3 — Scan supplier / purchase order forms (quick read)
- Quick pass over `features/stores/components/` for any supplier or purchase order create/edit forms
- Add `comingSoon: true` registry entries for Enter/Esc if found
- Keep this task short — not more than 2-3 files

---

## Group 7: Verification

### Task 7.1 — Sidebar level verification
- Profile: In inline mode, confirm Level 1 (M/C/R), Level 2 (0-4), Level 3 (K/O on security) all show badges
- Profile: Confirm `A` opens avatar upload and `B` opens banner upload
- Store: In inline mode, confirm Level 1 (M/J/R), Level 2 (0-6), Level 3 (1-6 on settings sub-nav) all show badges
- Store: Confirm `J` → `1`-`6` navigate to the correct settings sub-page

### Task 7.2 — POS status bar verification
- Switch to `bar` mode on new-sale: confirm `Q` and `W` appear in idle and cart states
- With search results: confirm all 4 arrow directions appear
- With checkout open: confirm `D`, `Alt+1-5`, `Alt+↵` appear

### Task 7.3 — Order detail verification
- Navigate to an order detail page
- Confirm status bar shows Esc/E/C hints in bar mode
- Confirm `Esc` navigates back
- Confirm `C` copies the reference

### Task 7.4 — Product form verification
- Open the create product dialog (press `C` on store dashboard)
- Confirm `Esc` closes it
- Confirm `Enter` advances/submits (without triggering from a textarea)

### Task 7.5 — Help modal verification
- Open the help modal (`H`) from the POS page
- Confirm new checkout entries (U, D, Alt+1-5, Alt+Enter) appear without duplicates
- Open from the order detail page and confirm order entries appear
