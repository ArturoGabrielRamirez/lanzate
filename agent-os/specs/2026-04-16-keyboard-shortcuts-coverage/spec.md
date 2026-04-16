# Specification: Keyboard Shortcuts Coverage Completion

## Goal
Complete keyboard shortcuts coverage across the entire Lanzate private app by replacing the fragile manual-props `ShortcutsStatusBar` with a self-configuring auto-contextual component, wiring up missing profile and stores-list page shortcuts, ensuring every private page has at minimum the disabled indicator and H key anchor, creating a POS UI Zustand store for cross-component state sharing, and standardizing `ShortcutBadge` / `InlineShortcut` placement in inline mode.

## User Stories
- As a POS operator, I want the shortcuts status bar to automatically reflect my current context so that I always see relevant hints without developers needing to manually wire every page.
- As a user on the profile page, I want keyboard shortcuts (1-5, E, A, B) to work for tab switching and actions so that I can navigate my profile without the mouse.
- As a user on the stores list page, I want to press 1-5 to open a store and N to create a new store so that I can access my stores quickly.

## Specific Requirements

**Auto-contextual GlobalShortcutsStatusBar**
- Create `features/global/components/keyboard-shortcuts/global-shortcuts-status-bar.tsx` as a single zero-prop client component
- Use `usePathname()` to detect the current route context: dashboard (`/dashboard`), POS (`/new-sale`), profile (`/profile`), store (`/stores/[subdomain]`), stores list (`/stores` exact)
- For POS context, read `hasCartItems`, `hasSearchResults`, `isCheckoutOpen`, `hasActiveSearch` from the new `pos-ui-store` Zustand store (requirement 5)
- For store context, derive `activeTab` from the pathname segment after subdomain (same logic as `StoreKeyboardShortcutsProvider`)
- Reuse all existing `ShortcutEntry[]` arrays already defined in `shortcuts-status-bar.tsx` -- extract them into a shared constants object or keep them in the same file
- Render the disabled-mode corner indicator and the inline-mode H anchor from this component so every private page gets them automatically
- Place `GlobalShortcutsStatusBar` once in `app/[locale]/(private)/layout.tsx` alongside `KeyboardShortcutsProvider`
- Remove all manual `ShortcutsStatusBar` renders: from `pos-page-content.tsx`, `dashboard/page.tsx`, `store-keyboard-shortcuts-provider.tsx`, and `profile-keyboard-shortcuts-provider.tsx`

**POS UI Zustand store**
- Create `features/sales/stores/pos-ui-store.ts` using `zustand` (no `persist` -- this is ephemeral UI state)
- State shape: `hasCartItems: boolean`, `hasSearchResults: boolean`, `isCheckoutOpen: boolean`, `hasActiveSearch: boolean`
- Expose setters: `setHasCartItems`, `setHasSearchResults`, `setIsCheckoutOpen`, `setHasActiveSearch`, plus a `resetPosUi` that resets all to false
- Add types to `features/sales/types/pos-ui-store.types.ts`
- In `PosPageContentBody`, call the setters whenever the corresponding local state changes (via `useEffect` syncs or direct calls alongside existing `setState`)
- `GlobalShortcutsStatusBar` reads from this store only when the pathname matches POS context

**Profile shortcuts wiring**
- `ProfileKeyboardShortcutsProvider` already dispatches `CustomEvent` for `onEdit`, `onAvatar`, `onBanner`, `onEmail`, `onPassword` -- these are correctly wired
- Add `useEffect` listeners in the actual profile page components to respond to these events (e.g., `shortcuts:profile:edit` triggers the edit form toggle, `shortcuts:profile:avatar` opens the avatar upload dialog)
- Verify that `ProfileAdminSidebar` already passes `shortcut` prop on `NavBtn` items -- it does for tabs 1-4 and support (5). Confirm `ShortcutBadge` renders on these in inline mode via the `Item` component's `shortcutKey` prop
- Add a `ShortcutsStatusBar` context set for profile: create a `profileShortcuts` array in the status bar constants showing `1-5` tab hints plus context-specific action hints (E/A/B on tab 1, M/P on tab 3)

**Stores list page shortcuts**
- In `StoresGrid` component (already calls `useKeyboardShortcuts` with `isInDashboard`), the dashboard shortcuts handle 1-5 for store selection -- this already works for the dashboard page
- Create a new `StoresListKeyboardShortcutsProvider` client component in `features/stores/components/stores-list-keyboard-shortcuts-provider.tsx`
- Register shortcuts: `1-5` to open the Nth store (reuse the router push pattern from `StoresGrid`), `N` to navigate to create-store page
- Render this provider in the stores list page or create a stores list layout
- Add a `storesListShortcuts` array to the status bar constants: `{ keys: ['1-5'], label: 'Abrir tienda' }`, `{ keys: ['N'], label: 'Nueva tienda' }`, `{ keys: ['H'], label: 'Ayuda' }`
- Add `InlineShortcut` to `StoreCard` for desktop -- this already exists (`index < 5 && <InlineShortcut ...>`)

**Disabled indicator and H key on every private page**
- Currently the disabled indicator and inline-mode H anchor are rendered by `ShortcutsStatusBar` which must be explicitly placed per page
- Moving these to `GlobalShortcutsStatusBar` (placed once in private layout) solves this automatically
- Verify that `KeyboardShortcutsProvider` (already in private layout) registers H globally -- it does via `useGlobalShortcuts`
- Verify that A (toggle hint mode) works globally -- it does, with profile-page exclusion already handled
- No additional work needed beyond the `GlobalShortcutsStatusBar` migration

**Inline mode ShortcutBadge standardization**
- Audit all interactive elements with registered shortcuts and ensure `ShortcutBadge` / `shortcutKey` is present
- `ProfileAdminSidebar` NavBtn items already pass `shortcut` prop; `SidebarSection` already passes `shortcutKey` to `Item` -- confirm rendering works in inline mode
- `StoreAdminSidebar` NavBtn items: verify they also pass `shortcut` prop for their navigation items (1-5, M, J, R)
- POS buttons (`PosCheckoutFooter` Cobrar button, `PosScanFab`, void button): verify `InlineShortcut` or `shortcutKey` is present
- `StoreCard`: already has `InlineShortcut` for index < 5 -- no change needed
- For navigation links in `DesktopNavLinks` or `PrivateHeaderNav`: add `InlineShortcut` showing the Alt+key combo when in inline mode

**Add stores-list status bar context to the status bar shortcuts data**
- Add a `storesListShortcuts: ShortcutEntry[]` constant alongside the existing shortcut arrays
- Add a `profileShortcuts: ShortcutEntry[]` set (differentiated by active tab, similar to how store shortcuts work with `storeActiveTab`)

**i18n: add missing translation keys**
- Add keys under `shortcuts.storesList.*` namespace in `messages/es.json` and `messages/en.json` for stores list shortcuts
- Add keys under `shortcuts.profile.*` if any descriptions are missing for the status bar labels
- Status bar labels are hardcoded in Spanish (matching existing pattern) -- no i18n needed for status bar hint labels themselves

## Existing Code to Leverage

**`features/global/components/keyboard-shortcuts/shortcuts-status-bar.tsx`**
- Contains all `ShortcutEntry[]` arrays for every context (idle, cart, search, checkout, dashboard, store tabs)
- The rendering logic for disabled/inline/bar modes is the template for `GlobalShortcutsStatusBar`
- Extract the shortcut arrays as named exports or keep in the new file; delete the old `ShortcutsStatusBar` component after migration

**`features/global/stores/keyboard-shortcuts-store.ts`**
- Zustand store pattern with `persist` middleware to follow for creating `pos-ui-store.ts` (but without persist)
- Same `create<Type>()` pattern, functional style, no classes

**`features/stores/components/store-keyboard-shortcuts-provider.tsx`**
- Shows the pattern for deriving `activeTab` from pathname segments -- reuse this logic in `GlobalShortcutsStatusBar` for store context detection
- After migration, this component should only register shortcuts (via `useKeyboardShortcuts` and `useHotkeys`) and no longer render `ShortcutsStatusBar`

**`features/profile/components/profile-keyboard-shortcuts-provider.tsx`**
- Already wires profile shortcuts and dispatches `CustomEvent` for actions
- Returns `null` today; after migration it continues returning `null` since status bar rendering moves to `GlobalShortcutsStatusBar`

**`features/global/components/item/item.tsx` with `shortcutKey` prop**
- `Item` component already supports rendering a `ShortcutBadge` via its `shortcutKey` prop
- `SidebarSection` already passes `btn.shortcut?.[0]` to `Item`'s `shortcutKey` in nav variant -- this is the standardized way to show inline hints on sidebar items

## Out of Scope
- Customizable key bindings or user-configurable shortcut remapping
- Mobile shortcut support -- all hints and status bar remain desktop-only (`hidden lg:block`)
- Animated transitions for hint show/hide beyond what already exists
- Command palette (cmdk) changes -- only register shortcuts in the registry
- New shortcut keys not described in this spec (e.g., no new POS shortcuts)
- Persisting POS UI state across page navigations -- `pos-ui-store` is ephemeral
- Shortcut conflict detection engine
- Analytics or telemetry for shortcut usage
- Changes to the `KeyboardShortcutsHelp` modal content or layout
- Tests for keyboard shortcuts (deferred to a dedicated testing branch)
