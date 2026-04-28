# Specification: Shortcuts Audit & Detail Pages Coverage

## Goal

Fix broken shortcut wiring left from the previous branches, complete the three-level sidebar hint hierarchy for profile and store admin, fill every gap between registered handlers and what the status bar/help modal advertise, and add first-level shortcut coverage to the order detail page and product edit form. Forms that are too complex to fully cover in this branch are registered as `comingSoon` entries in the help modal registry.

## Background

The previous branches (`feature/keyboard-shortcuts` and `feature/keyboard-shortcuts-coverage`) established the system architecture and covered the POS page (new-sale) as the gold standard. The partner's subsequent work introduced contextual options (fulfillment, checkout settings, payment methods) and new UI sections that either broke existing shortcut wiring or were added without shortcut coverage. This branch audits and corrects all identified gaps.

## Sidebar Shortcut Hierarchy

Both sidebars have a consistent 3-level structure. All three levels must show shortcut hints in inline mode:

**Profile sidebar:**
- Level 1 — tab buttons: `M` Navigation · `C` Preferences · `R` Resources
- Level 2 — items in tab M: `0` Back · `1` Profile · `2` Billing · `3` Security · `4` Notifications
- Level 3 — contextual sub-nav: Security → `K` password · `O` email; Billing → scan only (no in-page shortcuts); Notifications → scan only

**Store admin sidebar:**
- Level 1 — tab buttons: `M` Nav · `J` Settings · `R` Help
- Level 2 — items in tab M: `0` Back · `1` Dashboard · `2` Products · `3` Orders · `4` Operations · `5` History · `6` Settings
- Level 3 — contextual sub-nav by segment:
  - `products`: `F` all · `G` categories ✓ (already wired)
  - `operations`: `S` branches · `L` employees · `V` suppliers · `U` orders ✓ (already wired)
  - `settings`: `1` General · `2` Payments · `3` POS · `4` Alerts · `5` Appearance · `6` Danger ✗ (missing)
- Level 2 in tab J: `1`-`6` settings items ✓ (already wired)

## Specific Requirements

### Group 1 — Fix broken sidebar wiring

**Profile: avatar (A) and banner (B) dead shortcuts**
- `ProfileKeyboardShortcutsProvider` dispatches `shortcuts:profile:avatar` and `shortcuts:profile:banner` CustomEvents when A/B are pressed on profile tab 1
- No component currently listens for these events — they fire into the void
- Find the profile page component that owns the avatar upload trigger and the banner/cover photo upload trigger
- Add `useEffect` listeners for each event that programmatically trigger the respective upload dialog (same pattern as `shortcuts:profile:edit` → `editTriggerRef.current?.click()` in `profile-header-toolbar.tsx`)

**Store settings sub-nav (Level 3 in tab M):**
- `getSubNavButtons` in `store-admin-sidebar.constants.tsx` for `case 'settings'` has no `shortcut` props — items render without badges
- Add `shortcut: ['1']` through `shortcut: ['6']` matching: General=1, Payments=2, POS=3, Alerts=4, Appearance=5, Danger=6
- In `store-keyboard-shortcuts-provider.tsx`, the `routes[1]` map (settings tab routes) currently only has one entry: `routes[1][1] = '/settings/danger'`
- Expand `routes[1]` to include all 6 routes: `1` → general, `2` → payments, `3` → pos, `4` → alerts, `5` → appearance, `6` → danger
- The `STORE_SETTINGS_SECTIONS` constants already define the correct path segments — use them

### Group 2 — Status bar hints: fill POS gaps

All gaps are in `features/global/constants/keyboard-shortcuts.ts` in the `ShortcutEntry[]` arrays.

**`idleShortcuts` — add:**
- `{ keys: ['Q'], label: 'Tienda' }` (store selector)
- `{ keys: ['W'], label: 'Sucursal' }` (branch selector)

**`cartShortcuts` — add:**
- `{ keys: ['Q'], label: 'Tienda' }`
- `{ keys: ['W'], label: 'Sucursal' }`
- `{ keys: ['B'], label: 'Buscar' }` (USB barcode / search focus)

**`searchShortcuts` — add:**
- `{ keys: ['←', '→'], label: 'Navegar' }` (currently only shows `↓`)
- `{ keys: ['↑'], label: 'Subir' }` (currently only shows `↓`)

**`checkoutShortcuts` — add:**
- `{ keys: ['1-5'], label: 'Modo' }` (switch checkout mode)
- `{ keys: ['D'], label: 'Dirección' }` (delivery address panel)
- `{ keys: ['↑', '↓', '←', '→'], label: 'Navegar pagos' }` (payment row navigation)

Note: `Alt+Enter` (add payment row) is removed — `+` already covers this and Alt combos risk conflicting with native browser shortcuts.

### Group 3 — Help modal registry: fill missing entries

All gaps are in `KEYBOARD_SHORTCUTS[]` in `features/global/constants/keyboard-shortcuts.ts`.

Add missing `ShortcutDefinition` entries (category `pos`, subcategory `checkout`):
- `U` → customer field focus (`shortcuts.pos.checkoutCustomer`)
- `D` → delivery address panel (`shortcuts.pos.checkoutAddress`)
- `1-5` → switch checkout mode (`shortcuts.pos.checkoutModeSwitch`) — mark with `conditionText` "checkout abierto" to disambiguate from store nav 1-5
- `H` → focus time input in date picker (`shortcuts.pos.checkoutTime`) — internal but discoverable
- `C` (checkout context) → jump to payment amount field (`shortcuts.pos.checkoutPaymentFocus`)

Note: `Alt+1-5` and `Alt+Enter` are removed from the codebase (see Group 2 handler fix below) — no registry entries for them.

Add i18n keys to `messages/es.json` and `messages/en.json` for any new `shortcuts.*` keys used.

### Group 4 — Order detail shortcuts

The order detail page (`/stores/[subdomain]/orders/[orderId]`) has zero shortcut coverage. Add a minimal first-level set:

**Handler registration** — in the order detail page component or a new `OrderDetailKeyboardShortcutsProvider`:
- `Esc` → navigate back to orders list (or close if opened as dialog/drawer)
- `E` → trigger edit mode / open edit panel (if applicable)
- `C` → copy order reference / order number to clipboard (low-friction, always safe)

**Status bar** — add `orderDetailShortcuts: ShortcutEntry[]` array:
- `{ keys: ['Esc'], label: 'Volver' }`
- `{ keys: ['E'], label: 'Editar' }`
- `{ keys: ['C'], label: 'Copiar ref.' }`

**`GlobalShortcutsStatusBar`** — add pathname detection for `/orders/[id]` segment within a store and map it to `orderDetailShortcuts`.

**Registry** — add `ShortcutDefinition` entries for each handler.

### Group 5 — Product edit form shortcuts

The product edit form (triggered by `C` in store dashboard/products) has zero internal shortcuts. Add entry-level coverage:

- `Enter` → submit the form (if no focused textarea) — use `enableOnFormTags: ['INPUT', 'SELECT']`
- `Esc` → close/cancel the form dialog

These are registered within the create/edit product form component. Add `comingSoon` registry entries for richer shortcuts (field focus, image upload, variant navigation) to be completed in a dedicated forms branch.

### Group 6 — Form coverage scan

Perform a targeted read of:
- `features/products/components/create-form/` — identify if Enter/Esc are already handled or need adding (Group 5 covers the outcome)
- `features/stores/components/create-branch-form/` — same scan; add `comingSoon` entries if no shortcuts exist
- `features/stores/components/edit-branch/` or similar — same scan

For any form with zero shortcuts: add `comingSoon: true` entries to `KEYBOARD_SHORTCUTS[]` for Enter (save) and Esc (cancel) so the help modal at least acknowledges them. Do not register actual handlers in this group.

### Group 7 — Verification

- Navigate each private route and confirm Level 1/2/3 sidebar hints appear in inline mode
- Confirm profile A/B shortcuts now trigger their dialogs
- Confirm store settings 1-6 navigate to the correct sub-page
- Confirm POS status bar shows Q, W, B in idle and cart contexts
- Confirm order detail Esc/E/C work
- Confirm product form Enter/Esc work
- Confirm help modal shows new entries without duplicates

## Out of Scope

- Full keyboard coverage for complex forms (suppliers, employees, purchase orders) — deferred to `feature/shortcuts-forms`
- Shortcut coverage for billing and subscription pages
- Notifications page in-page shortcuts (tab navigation `4` is sufficient for now)
- Profile preferences tab (C) — all items are disabled/coming soon
- Animated shortcut hint transitions
- Mobile shortcut support
- Shortcut conflict detection
