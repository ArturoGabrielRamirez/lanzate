# Specification: Sistema de Atajos de Teclado con Hints Visuales

## Goal
Implementar un sistema de keyboard shortcuts con hints visuales en toda la app Lanzate POS, adaptando el sistema del backup existente al feature-based architecture actual, con soporte i18n para descripciones y un store Zustand para controlar la visibilidad de los hints.

## User Stories
- As a POS operator, I want to use keyboard shortcuts during sales so that I can work faster without reaching for the mouse.
- As a user navigating the app, I want to press H to see all available shortcuts so that I can learn and remember them quickly.
- As a user, I want to toggle shortcut hint visibility (always/hover/never) so that I can reduce visual noise once I memorize the shortcuts.

## Specific Requirements

**Shortcut definition registry**
- Define all shortcuts as a single typed data structure (array of shortcut definitions) with fields: key combo, description i18n key, category/context, condition text, and optional `comingSoon` boolean flag
- Categories: `global`, `pos`, `profile`, `store`
- Shortcuts flagged `comingSoon` appear in the help modal with a "Proximamente" badge but their key handler is never registered
- Keys (mnemonics) are always in Spanish and do NOT change per locale; only description strings are translated via `next-intl`

**Zustand store for hint mode**
- Create `features/global/stores/keyboard-shortcuts-store.ts` using `zustand` with `persist` middleware (localStorage key `keyboard-shortcuts-storage`)
- State: `hintMode: 'always' | 'hover' | 'never'` (default `'hover'`), `setHintMode`, `toggleHintMode` (cycles through modes)
- This is the first Zustand store in the project; follow the pattern from `backup/features/global/stores/keyboard-shortcuts-store.ts` but use functions only (no classes)

**Global shortcuts hook (`useGlobalShortcuts`)**
- Create `features/global/hooks/use-global-shortcuts.ts` using `react-hotkeys-hook`
- Register: `Ctrl+K` (no-op, handled by cmdk, just register for the help modal), `Ctrl+N` (navigate `/new-sale`), `Ctrl+D` (navigate `/dashboard`), `Ctrl+T` (navigate `/stores`), `Ctrl+P` (navigate `/profile`), `H` (toggle help modal open state)
- Use `useRouter` from `next/navigation` for navigation; use locale-aware paths via `usePathname` or prefix from context
- `Ctrl+` combos use `enableOnFormTags: true`; single-letter `H` uses `enableOnFormTags: false`
- Accept a `disabled` flag to suppress all shortcuts (e.g., when a dialog is open)

**Context-specific shortcuts hook (`useKeyboardShortcuts`)**
- Create `features/global/hooks/use-keyboard-shortcuts.ts` accepting a config object with callback props and context flags (`isInPos`, `isInProfile`, `isInStore`, `hasCartItems`, `activeProfileTab`, `disabled`)
- POS context shortcuts: `C` (cobrar), `S` (scanner), `X` (void/clear cart), `Ctrl+B` (focus search), `Esc` (clear search), `+`/`-` (quantity), and `comingSoon` entries `V`, `P`, `B`
- Profile context shortcuts: `1-5` for tab navigation, `E` (edit), `A` (avatar), `B` (banner) on tab 1; `M` (email), `P` (password) on tab 2
- Store context shortcuts: `1-6` for section navigation (operations, products, orders, history, settings, support)
- All single-letter shortcuts use `enableOnFormTags: false` to avoid firing while typing in inputs

**Help modal (`KeyboardShortcutsHelp`)**
- Create `features/global/components/keyboard-shortcuts/keyboard-shortcuts-help.tsx` as a client component
- Opens via `H` key or a trigger button; uses shadcn `Dialog` component
- Groups shortcuts by category with translated section headers and descriptions using `useTranslations('shortcuts')`
- Shows only shortcuts relevant to the current context (global always visible, context-specific based on current route)
- Shortcuts with `comingSoon: true` render with a shadcn `Badge` showing "Proximamente"
- Contextual info `Alert` at the top explaining that single-letter shortcuts don't fire in text inputs

**Inline shortcut hint components**
- Create `features/global/components/keyboard-shortcuts/shortcut-hint.tsx` exporting `ShortcutHint` and `InlineShortcut`
- `ShortcutHint`: renders a `Badge` with `kbd` elements for keys plus an optional label; respects `hintMode` from store (visible always, on hover via CSS, or hidden)
- `InlineShortcut`: compact inline `kbd` rendering for embedding inside buttons (e.g., the Cobrar button shows `C`)
- Both components read `hintMode` from the Zustand store to control visibility; use `hidden lg:block` to hide on mobile

**Shortcuts status bar**
- Create `features/global/components/keyboard-shortcuts/shortcuts-status-bar.tsx`
- Fixed floating bar at bottom center (`fixed bottom-4 left-1/2 -translate-x-1/2`) shown only on `lg:` screens and only in POS context
- Displays different shortcut sets depending on `hasCartItems` state (cart-action shortcuts vs. search/scanner shortcuts)
- Uses `ShortcutHint` sub-components; hidden on mobile via `hidden lg:block`

**Shortcuts toggle**
- Create `features/global/components/keyboard-shortcuts/shortcuts-toggle.tsx`
- Button cycling through `always` / `hover` / `never` with icon (`Eye`, `Pointer`, `EyeOff` from lucide-react) and a `Tooltip` showing current mode
- Place in POS toolbar (`pos-toolbar.tsx`) and optionally in the help modal footer

**Integration points**
- `app/[locale]/(private)/layout.tsx`: add a client wrapper component that calls `useGlobalShortcuts()` and renders `KeyboardShortcutsHelp`; the layout is a server component so the wrapper must be a separate client component
- `features/sales/components/pos-page-content.tsx`: call `useKeyboardShortcuts` with POS callbacks wired to existing cart state and handlers (`openDialog`, `setCartItems`, search focus, etc.)
- `features/profile/`: wire profile shortcuts in the profile layout or page, connecting tab navigation callbacks to existing router push
- `app/[locale]/(private)/stores/[subdomain]/layout.tsx`: wire store section shortcuts to navigate between operations/products/orders/history/settings/support
- Add `InlineShortcut` to key POS buttons (Cobrar footer button, scan FAB, clear cart button)
- Add `ShortcutsStatusBar` inside `PosPageContentBody`
- Add `ShortcutsToggle` to `PosToolbar`

**i18n translations**
- Add namespace `shortcuts` to `messages/es.json` and `messages/en.json` with keys for all shortcut descriptions and category headers
- Keys follow pattern: `shortcuts.global.search`, `shortcuts.pos.checkout`, `shortcuts.profile.editProfile`, etc.
- Only descriptions are translated; key labels (the actual keyboard key letter) stay hardcoded

## Existing Code to Leverage

**`backup/features/global/hooks/use-keyboard-shortcuts.tsx`**
- Contains the full pattern for registering shortcuts with `react-hotkeys-hook` using context flags and callback props
- Adapt the config object pattern but split into `useGlobalShortcuts` (layout-level) and `useKeyboardShortcuts` (context-level)
- Update route paths from backup (`/sale` to `/new-sale`, `/account` to `/profile`, etc.) and add locale prefix
- Remove class-based or window.confirm patterns; use project conventions instead

**`backup/features/global/components/shortcuts.tsx`**
- Contains `ShortcutHint`, `ShortcutsStatusBar`, and `InlineShortcut` components ready to adapt
- Reuse the `kbd` styling patterns and floating bar positioning
- Add `hintMode` awareness (the backup components don't check the store for visibility)

**`backup/features/global/stores/keyboard-shortcuts-store.ts`**
- Zustand store with `persist` middleware; directly reusable pattern
- Same state shape (`hintMode`, `setHintMode`, `toggleHintMode`) applies to the new project

**`features/sales/components/pos-page-content.tsx`**
- Already has `cartItems` state, `openDialog` (checkout), search bar, and scan FAB
- The wiring point for POS shortcuts; callbacks like `setCartItems([])` for void, `openDialog()` for checkout already exist
- Uses `useTranslations('store.sales.pos')` showing how i18n is integrated in this feature

**`app/[locale]/(private)/layout.tsx`**
- Server component wrapping all private routes with `TooltipProvider`, `BottomNavProvider`, `AccessManagerProvider`
- Global shortcuts client wrapper should be added inside this provider tree as a sibling to children
- Cannot call hooks directly here; needs a new client component wrapper

## Out of Scope
- USB barcode scanner integration (marked `comingSoon`)
- Print ticket functionality (marked `comingSoon`)
- Change/vuelto calculation shortcut (marked `comingSoon`)
- Command palette (cmdk) implementation -- already exists, only register `Ctrl+K` in the shortcut registry
- Mobile shortcut support -- hints and status bar are desktop-only (`hidden lg:block`)
- Customizable key bindings -- shortcuts are hardcoded
- Shortcut conflict detection or resolution engine
- Analytics or telemetry for shortcut usage
- Animated transitions for hint show/hide
- Persisting shortcut usage history or frequency
