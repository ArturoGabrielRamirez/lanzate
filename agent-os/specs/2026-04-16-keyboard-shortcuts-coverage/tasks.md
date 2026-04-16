# Tasks: Keyboard Shortcuts Coverage Completion

## Group 1: Infrastructure — POS UI Zustand Store

### Task 1.1: Create POS UI store types
- **File:** `features/sales/types/pos-ui-store.types.ts`
- Define `PosUiStore` interface with fields: `hasCartItems: boolean`, `hasSearchResults: boolean`, `isCheckoutOpen: boolean`, `hasActiveSearch: boolean`
- Define setters: `setHasCartItems(v: boolean)`, `setHasSearchResults(v: boolean)`, `setIsCheckoutOpen(v: boolean)`, `setHasActiveSearch(v: boolean)`, `resetPosUi()`
- Export from `features/sales/types/index.ts` barrel

### Task 1.2: Create POS UI Zustand store
- **File:** `features/sales/stores/pos-ui-store.ts`
- Create store using `create<PosUiStore>()` -- no `persist` middleware (ephemeral state)
- All booleans default to `false`
- `resetPosUi` sets all booleans back to `false`
- Export `usePosUiStore`

### Task 1.3: Sync POS component state to the new store
- **File:** `features/sales/components/pos-page-content.tsx`
- Import `usePosUiStore`
- Add `useEffect` to sync `cartItems.length > 0` to `setHasCartItems`
- Add `useEffect` to sync `variantResults.length > 0` to `setHasSearchResults`
- Add `useEffect` to sync `isCheckoutOpen` to `setIsCheckoutOpen`
- Add `useEffect` to sync `query.length > 0` to `setHasActiveSearch`
- Call `resetPosUi()` on component unmount (cleanup in `useEffect`)

---

## Group 2: GlobalShortcutsStatusBar — Auto-contextual Component

### Task 2.1: Create GlobalShortcutsStatusBar component
- **File:** `features/global/components/keyboard-shortcuts/global-shortcuts-status-bar.tsx`
- Zero-prop client component (`'use client'`)
- Import `usePathname` from `next/navigation`
- Import `useKeyboardShortcutsStore` for `hintMode`
- Import `usePosUiStore` for POS state (only read when pathname matches `/new-sale`)
- Detect context from pathname:
  - `/dashboard` -> dashboard shortcuts
  - `/new-sale` -> POS shortcuts (read from POS UI store)
  - `/profile` -> profile shortcuts (derive active tab from pathname segment)
  - `/stores/[subdomain]` (has a second segment after `/stores/`) -> store shortcuts (derive `activeTab` from segment)
  - `/stores` (exact, no subdomain) -> stores list shortcuts
  - anything else -> global-only (idle hints)
- Copy all `ShortcutEntry[]` arrays from current `shortcuts-status-bar.tsx`
- Add new arrays: `profileTabShortcuts` (differentiated by tab), `storesListShortcuts`
- Render disabled-mode corner indicator, inline-mode H anchor, or bar-mode full bar -- same JSX as current `ShortcutsStatusBar`
- Profile shortcuts by tab:
  - Tab 1 (perfil): `1-5 Navegar`, `E Editar`, `A Avatar`, `B Portada`, `H Ayuda`
  - Tab 2 (billing): `1-5 Navegar`, `H Ayuda`
  - Tab 3 (security): `1-5 Navegar`, `M Email`, `P Contraseña`, `H Ayuda`
  - Tab 4-5: `1-5 Navegar`, `H Ayuda`
- Stores list shortcuts: `1-5 Abrir tienda`, `N Nueva tienda`, `H Ayuda`

### Task 2.2: Export from barrel and register in private layout
- **File:** `features/global/components/keyboard-shortcuts/index.ts` -- add `GlobalShortcutsStatusBar` export
- **File:** `app/[locale]/(private)/layout.tsx` -- add `<GlobalShortcutsStatusBar />` as a sibling to `<KeyboardShortcutsProvider />`

### Task 2.3: Remove manual ShortcutsStatusBar renders
- **File:** `features/sales/components/pos-page-content.tsx` -- remove `<ShortcutsStatusBar hasCartItems={...} ... />` render and its import
- **File:** `app/[locale]/(private)/dashboard/page.tsx` -- remove `<ShortcutsStatusBar isDashboard />` render and its import
- **File:** `features/stores/components/store-keyboard-shortcuts-provider.tsx` -- remove `<ShortcutsStatusBar isStore storeActiveTab={...} />` render; component should return `null` (only registers shortcuts)
- **File:** `features/profile/components/profile-keyboard-shortcuts-provider.tsx` -- already returns `null`; no change needed

### Task 2.4: Deprecate or remove old ShortcutsStatusBar
- **File:** `features/global/components/keyboard-shortcuts/shortcuts-status-bar.tsx` -- delete the file entirely (all its logic is now in `global-shortcuts-status-bar.tsx`)
- **File:** `features/global/components/keyboard-shortcuts/index.ts` -- remove `ShortcutsStatusBar` export
- **File:** `features/global/types/keyboard-shortcuts.types.ts` -- remove `ShortcutsStatusBarProps` interface (no longer needed since the new component has zero props)

---

## Group 3: Stores List Page Shortcuts

### Task 3.1: Create StoresListKeyboardShortcutsProvider
- **File:** `features/stores/components/stores-list-keyboard-shortcuts-provider.tsx`
- Client component that registers stores-list-specific shortcuts
- Use `useHotkeys` to register `n` key (Nueva tienda) -> `router.push('/stores/create')` with `enableOnFormTags: false`
- The 1-5 shortcuts for opening stores are already handled by `StoresGrid` via `useKeyboardShortcuts({ isInDashboard: true, onSelectStore })` -- verify this works on the `/stores` page too (it should since `StoresGrid` is rendered there)
- If `StoresGrid`'s `isInDashboard` flag causes issues on the stores list page, refactor: rename to `isInStoresList` or add a separate `isInStoresList` flag, or simply register the 1-5 shortcuts directly in this provider instead

### Task 3.2: Add provider to stores list page
- **File:** `app/[locale]/(private)/stores/page.tsx` -- add `<StoresListKeyboardShortcutsProvider />` render (import the new component)
- Alternatively, create `app/[locale]/(private)/stores/layout.tsx` if a stores list layout does not exist, and place it there (but only if the layout does not wrap `[subdomain]` routes -- check the route structure)

### Task 3.3: Add stores list shortcuts to the registry
- **File:** `features/global/constants/keyboard-shortcuts.ts` -- add `ShortcutDefinition` entries for stores list: `N` (nueva tienda, category `dashboard` or new category `storesList`), `1-5` (open store, already exists under `dashboard`)
- If adding a new category `storesList`, update `ShortcutCategory` type in `features/global/types/keyboard-shortcuts.types.ts`

### Task 3.4: Add i18n keys for stores list shortcuts
- **File:** `messages/es.json` -- add `shortcuts.storesList.newStore: "Crear nueva tienda"`, `shortcuts.storesList.openStore: "Abrir tienda"`
- **File:** `messages/en.json` -- add `shortcuts.storesList.newStore: "Create new store"`, `shortcuts.storesList.openStore: "Open store"`

---

## Group 4: Profile Shortcuts — Event Listeners in Page Components

### Task 4.1: Wire profile edit event in the profile main page
- Identify the profile page component that renders the editable profile info (likely `features/profile/components/profile-info.tsx` or similar)
- Add a `useEffect` that listens for `shortcuts:profile:edit` CustomEvent and triggers the same action as clicking the Edit button
- Add a `useEffect` for `shortcuts:profile:avatar` that opens the avatar upload dialog
- Add a `useEffect` for `shortcuts:profile:banner` that opens the cover photo upload dialog
- Ensure cleanup: remove event listeners on unmount

### Task 4.2: Wire security tab events
- Identify the security page component (under `app/[locale]/(private)/profile/security/`)
- Add `useEffect` listeners for `shortcuts:profile:email` -> navigate to email change or trigger email edit
- Add `useEffect` listener for `shortcuts:profile:password` -> navigate to password change or trigger password edit

### Task 4.3: Add profile status bar context shortcuts
- Already handled in Task 2.1 when creating `profileTabShortcuts` arrays in `GlobalShortcutsStatusBar`
- Verify that the profile pathname parsing correctly detects the active tab segment (`billing`, `security`, `notifications`, `support`, or empty for tab 1)

---

## Group 5: Inline Mode ShortcutBadge Standardization

### Task 5.1: Verify StoreAdminSidebar passes shortcut props
- **File:** `features/stores/components/store-admin-sidebar.tsx`
- Check that `NavBtn` items for store navigation include `shortcut` prop (e.g., `shortcut: ['1']` for Dashboard, `shortcut: ['2']` for Products, etc.)
- Check that tab-switching buttons (M, J, R) also have `shortcut` props
- Add any missing `shortcut` props

### Task 5.2: Verify POS buttons have InlineShortcut / shortcutKey
- **File:** `features/sales/components/pos-checkout-footer.tsx` -- verify Cobrar button has `<InlineShortcut keys={['C']} />` or `shortcutKey="C"`
- **File:** `features/sales/components/pos-scan-fab.tsx` -- verify scan FAB has `shortcutKey="S"` or `<InlineShortcut keys={['S']} />`
- **File:** `features/sales/components/pos-toolbar.tsx` -- verify void/anular button has `shortcutKey="X"`
- **File:** `features/sales/components/pos-search-bar.tsx` -- verify search bar area has `<InlineShortcut keys={['B']} />`
- Add any missing inline shortcut indicators

### Task 5.3: Add InlineShortcut to desktop navigation links
- **File:** `features/layout/components/desktop-nav-links.tsx` -- for each nav link (Dashboard, Stores, Profile, New Sale), add `<InlineShortcut keys={['Alt', 'D']} />` (or the corresponding key) visible only when `hintMode === 'inline'`
- Import `useKeyboardShortcutsStore` and conditionally render based on `hintMode`
- Use `hidden lg:inline-flex` to keep them desktop-only

---

## Group 6: Cleanup and Verification

### Task 6.1: Verify every private page has the disabled indicator
- Navigate to each private route (dashboard, stores list, store detail, profile, new-sale, billing, security, notifications, support) and confirm:
  - In `disabled` mode: corner indicator with `A Atajos off` appears
  - In `inline` mode: corner indicator with `Atajos visibles` + `H Ayuda` appears
  - In `bar` mode: full contextual status bar appears with page-relevant hints
  - H key opens the help modal from every page

### Task 6.2: Verify no duplicate shortcut registrations
- After removing `ShortcutsStatusBar` from individual pages, confirm that `GlobalShortcutsStatusBar` does NOT register any shortcuts itself -- it only reads state and renders hints
- Confirm that `useGlobalShortcuts` (in `KeyboardShortcutsProvider`) remains the single place for H/A/E/I and Alt+key shortcuts
- Confirm that context providers (`StoreKeyboardShortcutsProvider`, `ProfileKeyboardShortcutsProvider`, `PosPageContentBody`) remain the single place for context-specific shortcuts

### Task 6.3: Update barrel exports
- **File:** `features/global/components/keyboard-shortcuts/index.ts` -- ensure clean exports: `GlobalShortcutsStatusBar`, `KeyboardShortcutsProvider`, `KeyboardShortcutsHelp`, `ShortcutHint`, `InlineShortcut`, `ShortcutBadge`, `ShortcutsToggle`
- **File:** `features/stores/components/index.ts` (if exists) -- export `StoresListKeyboardShortcutsProvider`
- **File:** `features/sales/stores/index.ts` (create if needed) -- export `usePosUiStore`
