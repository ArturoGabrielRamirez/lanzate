# Task Breakdown: Sistema de Atajos de Teclado con Hints Visuales

## Overview
Total Tasks: 6 Task Groups

## Task List

### Foundation Layer

#### Task Group 1: Types, Constants & Zustand Store
**Dependencies:** None

- [ ] 1.0 Complete types, constants, and store infrastructure
  - [ ] 1.1 Define types in `features/global/types/keyboard-shortcuts.types.ts`
    - `HintMode` type: `'always' | 'hover' | 'never'`
    - `KeyboardShortcutsStore` interface: `hintMode`, `setHintMode`, `toggleHintMode`
    - `ShortcutDefinition` type: `keyCombo`, `descriptionKey` (i18n key), `category` (`'global' | 'pos' | 'profile' | 'store'`), `conditionText?`, `comingSoon?`
    - `ShortcutCategory` type
    - Props types for all components: `ShortcutHintProps`, `InlineShortcutProps`, `ShortcutsStatusBarProps`, `ShortcutsToggleProps`, `KeyboardShortcutsHelpProps`
    - Props types for hook configs: `UseKeyboardShortcutsConfig`, `UseGlobalShortcutsConfig`
    - Export all types from `features/global/types/index.ts`
  - [ ] 1.2 Create shortcut definitions registry in `features/global/constants/keyboard-shortcuts.ts`
    - Single typed array of `ShortcutDefinition` objects
    - Global shortcuts: `Ctrl+K` (search), `Ctrl+N` (new sale), `Ctrl+D` (dashboard), `Ctrl+T` (stores), `Ctrl+P` (profile), `H` (help)
    - POS shortcuts: `C` (cobrar), `S` (scanner), `X` (void), `Ctrl+B` (focus search), `Esc` (clear search), `+`/`-` (quantity), plus `comingSoon` entries `V`, `P`, `B`
    - Profile shortcuts: `1-5` (tabs), `E` (edit), `A` (avatar), `B` (banner), `M` (email), `P` (password)
    - Store shortcuts: `1-6` (section navigation)
    - Keys are hardcoded in Spanish; `descriptionKey` uses i18n key pattern `shortcuts.[category].[action]`
  - [ ] 1.3 Create Zustand store in `features/global/stores/keyboard-shortcuts-store.ts`
    - Use `create` from `zustand` with `persist` middleware
    - localStorage key: `keyboard-shortcuts-storage`
    - State: `hintMode` (default `'hover'`), `setHintMode`, `toggleHintMode` (cycles always -> hover -> never)
    - Follow pattern from `backup/features/global/stores/keyboard-shortcuts-store.ts`
    - Add `'use client'` directive
    - Functions only, no classes
  - [ ] 1.4 Write 3 focused tests for the Zustand store
    - Test default `hintMode` is `'hover'`
    - Test `setHintMode` changes the mode
    - Test `toggleHintMode` cycles through all three modes in order
  - [ ] 1.5 Ensure store tests pass
    - Run ONLY the 3 tests written in 1.4

**Acceptance Criteria:**
- All types are defined in `/types` directory, not inline
- Constants registry is a single exportable typed array
- Zustand store persists to localStorage
- The 3 store tests pass
- No classes used anywhere

---

### Hooks Layer

#### Task Group 2: Global Shortcuts Hook & Context Shortcuts Hook
**Dependencies:** Task Group 1

- [ ] 2.0 Complete hooks layer
  - [ ] 2.1 Install `react-hotkeys-hook` dependency if not already present
    - Verify in `package.json`; install via `npm install react-hotkeys-hook` if missing
  - [ ] 2.2 Create `useGlobalShortcuts` hook in `features/global/hooks/use-global-shortcuts.ts`
    - Accept config: `{ disabled?: boolean }`
    - Use `useHotkeys` from `react-hotkeys-hook`
    - Register: `Ctrl+K` (no-op, cmdk handles it), `Ctrl+N` (navigate `/new-sale`), `Ctrl+D` (navigate `/dashboard`), `Ctrl+T` (navigate `/stores`), `Ctrl+P` (navigate `/profile`), `H` (toggle help modal state)
    - `Ctrl+` combos: `enableOnFormTags: true`
    - Single-letter `H`: `enableOnFormTags: false`
    - Use `useRouter` from `next/navigation` for navigation with locale-aware paths
    - Return help modal open state and setter for consumption by `KeyboardShortcutsHelp`
    - Add `'use client'` directive
  - [ ] 2.3 Create `useKeyboardShortcuts` hook in `features/global/hooks/use-keyboard-shortcuts.ts`
    - Accept config object matching `UseKeyboardShortcutsConfig` type with callback props and context flags: `isInPos`, `isInProfile`, `isInStore`, `hasCartItems`, `activeProfileTab`, `disabled`
    - POS callbacks: `onCheckout`, `onScan`, `onVoidCart`, `onFocusSearch`, `onClearSearch`, `onQuantityChange`
    - Profile callbacks: `onTabChange`, `onEdit`, `onAvatar`, `onBanner`, `onEmail`, `onPassword`
    - Store callbacks: `onSectionChange`
    - All single-letter shortcuts: `enableOnFormTags: false`
    - Skip registration for `comingSoon` shortcuts
    - Respect `disabled` flag to suppress all shortcuts
    - Add `'use client'` directive
  - [ ] 2.4 Write 4 focused tests for hooks
    - Test `useGlobalShortcuts` registers navigation shortcuts
    - Test `useGlobalShortcuts` respects `disabled` flag
    - Test `useKeyboardShortcuts` only registers POS shortcuts when `isInPos` is true
    - Test `useKeyboardShortcuts` skips `comingSoon` shortcuts
  - [ ] 2.5 Ensure hooks tests pass
    - Run ONLY the 4 tests written in 2.4

**Acceptance Criteria:**
- `react-hotkeys-hook` is installed
- Both hooks are client-only with `'use client'`
- Global shortcuts navigate to correct locale-aware paths
- Context shortcuts only register when their context flag is active
- `comingSoon` shortcuts are never registered as handlers
- The 4 hooks tests pass

---

### Visual Components Layer

#### Task Group 3: ShortcutHint, InlineShortcut, StatusBar, Toggle, Help Modal
**Dependencies:** Task Groups 1, 2

- [ ] 3.0 Complete all visual components
  - [ ] 3.1 Create `features/global/components/keyboard-shortcuts/shortcut-hint.tsx`
    - Export `ShortcutHint` component: renders shadcn `Badge` with `kbd` elements for keys plus optional label
    - Reads `hintMode` from Zustand store
    - `'always'`: always visible; `'hover'`: visible on hover via CSS (`opacity-0 group-hover:opacity-100`); `'never'`: hidden
    - Use `hidden lg:block` to hide on mobile
    - Add `'use client'` directive
  - [ ] 3.2 Create `InlineShortcut` in the same file or co-located
    - Compact inline `kbd` rendering for embedding inside buttons
    - Also reads `hintMode` from store; hidden on mobile via `hidden lg:inline-flex`
  - [ ] 3.3 Create `features/global/components/keyboard-shortcuts/shortcuts-status-bar.tsx`
    - Fixed floating bar: `fixed bottom-4 left-1/2 -translate-x-1/2`
    - Only visible on `lg:` screens (`hidden lg:flex`)
    - Accept `hasCartItems` prop to show different shortcut sets
    - Cart mode: cobrar (C), void (X), quantity (+/-)
    - Search mode: search (Ctrl+B), scanner (S)
    - Uses `ShortcutHint` sub-components
    - Add `'use client'` directive
  - [ ] 3.4 Create `features/global/components/keyboard-shortcuts/shortcuts-toggle.tsx`
    - Button that cycles through `always` / `hover` / `never` via `toggleHintMode` from store
    - Icons: `Eye` (always), `Pointer` (hover), `EyeOff` (never) from `lucide-react`
    - Wrap with shadcn `Tooltip` showing current mode label
    - Add `'use client'` directive
  - [ ] 3.5 Create `features/global/components/keyboard-shortcuts/keyboard-shortcuts-help.tsx`
    - Client component using shadcn `Dialog`
    - Accept open state and onOpenChange from parent (provided by `useGlobalShortcuts`)
    - Group shortcuts by category using the constants registry
    - Translate descriptions via `useTranslations('shortcuts')`
    - Show only shortcuts relevant to current context (global always, context-specific based on route)
    - `comingSoon` shortcuts render with shadcn `Badge` showing "Proximamente"
    - Info `Alert` at top explaining single-letter shortcuts don't fire in text inputs
  - [ ] 3.6 Create barrel export `features/global/components/keyboard-shortcuts/index.ts`
    - Export all components from the keyboard-shortcuts directory
  - [ ] 3.7 Write 5 focused tests for visual components
    - Test `ShortcutHint` renders keys and respects `hintMode: 'never'` (hidden)
    - Test `InlineShortcut` renders the key letter
    - Test `ShortcutsStatusBar` shows cart shortcuts when `hasCartItems` is true
    - Test `ShortcutsToggle` cycles through modes on click
    - Test `KeyboardShortcutsHelp` renders shortcut groups and `comingSoon` badge
  - [ ] 3.8 Ensure visual component tests pass
    - Run ONLY the 5 tests written in 3.7

**Acceptance Criteria:**
- All components use shadcn/ui primitives (Badge, Dialog, Tooltip, Alert)
- All components are client components with `'use client'`
- Props interfaces defined in `types/keyboard-shortcuts.types.ts`, not inline
- `hintMode` controls visibility correctly in all components
- Mobile is excluded via `hidden lg:block` / `hidden lg:flex`
- Uses `cn()` from `@/features/core/utils` for conditional classes
- The 5 component tests pass

---

### Integration Layer

#### Task Group 4: Private Layout Global Integration
**Dependencies:** Task Groups 1, 2, 3

- [ ] 4.0 Complete global layout integration
  - [ ] 4.1 Create client wrapper component `features/global/components/keyboard-shortcuts/keyboard-shortcuts-provider.tsx`
    - Client component that calls `useGlobalShortcuts()` and renders `KeyboardShortcutsHelp` with the open state
    - This component is needed because `app/[locale]/(private)/layout.tsx` is a server component
    - Add `'use client'` directive
  - [ ] 4.2 Add `KeyboardShortcutsProvider` to `app/[locale]/(private)/layout.tsx`
    - Import and render as sibling to `{children}` inside the existing provider tree
    - Do NOT convert layout to client component
  - [ ] 4.3 Manually verify global shortcuts work
    - `Ctrl+N`, `Ctrl+D`, `Ctrl+T`, `Ctrl+P` navigate correctly
    - `H` toggles the help modal
    - Shortcuts do not fire when typing in text inputs (except Ctrl combos)

**Acceptance Criteria:**
- Private layout remains a server component
- Client wrapper correctly calls hooks and renders help modal
- Global shortcuts work across all private routes
- No regressions to existing layout functionality

---

### Context Wiring Layer

#### Task Group 5: POS, Profile & Store Context Wiring
**Dependencies:** Task Group 4

- [ ] 5.0 Complete context-specific wiring
  - [ ] 5.1 Wire POS shortcuts in `features/sales/components/pos-page-content.tsx`
    - Call `useKeyboardShortcuts` with `isInPos: true`
    - Wire callbacks: `onCheckout` to `openDialog`, `onVoidCart` to `setCartItems([])`, `onFocusSearch` to search input ref focus, `onClearSearch` to clear search state, `onQuantityChange` to quantity adjustment logic
    - Pass `hasCartItems` from existing cart state
    - Pass `disabled` when dialogs are open
  - [ ] 5.2 Add `InlineShortcut` to key POS buttons
    - Cobrar footer button: show `C`
    - Scan FAB: show `S`
    - Clear cart button: show `X`
  - [ ] 5.3 Add `ShortcutsStatusBar` inside POS page content body
    - Pass `hasCartItems` prop from existing cart state
  - [ ] 5.4 Add `ShortcutsToggle` to `features/sales/components/pos-toolbar.tsx`
    - Place alongside existing toolbar actions
  - [ ] 5.5 Wire profile shortcuts in profile layout or page
    - Call `useKeyboardShortcuts` with `isInProfile: true`
    - Wire `onTabChange` to existing tab/router navigation (`1-5`)
    - Wire `onEdit`, `onAvatar`, `onBanner` for tab 1; `onEmail`, `onPassword` for tab 2
    - Pass `activeProfileTab` from current state
  - [ ] 5.6 Wire store shortcuts in `app/[locale]/(private)/stores/[subdomain]/layout.tsx`
    - Call `useKeyboardShortcuts` with `isInStore: true`
    - Wire `onSectionChange` to navigate between operations/products/orders/history/settings/support (`1-6`)
    - May need a client wrapper component if layout is server component
  - [ ] 5.7 Write 4 focused tests for context wiring
    - Test POS wiring calls `onCheckout` when `C` is pressed
    - Test POS `ShortcutsStatusBar` switches shortcut set based on `hasCartItems`
    - Test profile wiring navigates tabs on number keys
    - Test store wiring navigates sections on number keys
  - [ ] 5.8 Ensure context wiring tests pass
    - Run ONLY the 4 tests written in 5.7

**Acceptance Criteria:**
- POS shortcuts trigger correct existing handlers
- `InlineShortcut` hints appear on POS buttons (desktop only)
- `ShortcutsStatusBar` renders in POS with correct shortcut set
- `ShortcutsToggle` appears in POS toolbar
- Profile tab navigation works via number keys
- Store section navigation works via number keys
- The 4 context wiring tests pass

---

### i18n Layer

#### Task Group 6: Translation Keys
**Dependencies:** Task Group 5

- [ ] 6.0 Complete i18n integration
  - [ ] 6.1 Add `shortcuts` namespace to `messages/es.json`
    - Category headers: `shortcuts.categories.global`, `shortcuts.categories.pos`, `shortcuts.categories.profile`, `shortcuts.categories.store`
    - Global: `shortcuts.global.search`, `shortcuts.global.newSale`, `shortcuts.global.dashboard`, `shortcuts.global.stores`, `shortcuts.global.profile`, `shortcuts.global.help`
    - POS: `shortcuts.pos.checkout`, `shortcuts.pos.scanner`, `shortcuts.pos.void`, `shortcuts.pos.focusSearch`, `shortcuts.pos.clearSearch`, `shortcuts.pos.quantityUp`, `shortcuts.pos.quantityDown`, plus `comingSoon` entries
    - Profile: `shortcuts.profile.tab1` through `tab5`, `shortcuts.profile.edit`, `shortcuts.profile.avatar`, `shortcuts.profile.banner`, `shortcuts.profile.email`, `shortcuts.profile.password`
    - Store: `shortcuts.store.operations`, `shortcuts.store.products`, `shortcuts.store.orders`, `shortcuts.store.history`, `shortcuts.store.settings`, `shortcuts.store.support`
    - UI labels: `shortcuts.hintModes.always`, `shortcuts.hintModes.hover`, `shortcuts.hintModes.never`, `shortcuts.help.title`, `shortcuts.help.inputWarning`
  - [ ] 6.2 Add `shortcuts` namespace to `messages/en.json`
    - Same key structure as `es.json` but with English translations
    - Key labels (letters) remain the same -- only descriptions are translated
  - [ ] 6.3 Verify translations render correctly
    - Check help modal shows translated descriptions
    - Check `ShortcutsToggle` tooltip shows translated mode label
    - Verify switching locale updates descriptions but not key labels

**Acceptance Criteria:**
- Both `es.json` and `en.json` have complete `shortcuts` namespace
- All shortcut descriptions are translated
- Key labels are NOT translated (stay as hardcoded letters)
- Help modal and toggle tooltip display correct translations per locale

---

### Test Review

#### Task Group 7: Test Review & Gap Analysis
**Dependencies:** Task Groups 1-6

- [ ] 7.0 Review existing tests and fill critical gaps only
  - [ ] 7.1 Review tests from Task Groups 1-6
    - Review the 3 tests from Task Group 1 (store)
    - Review the 4 tests from Task Group 2 (hooks)
    - Review the 5 tests from Task Group 3 (components)
    - Review the 4 tests from Task Group 5 (context wiring)
    - Total existing tests: 16
  - [ ] 7.2 Analyze test coverage gaps for this feature only
    - Identify critical user workflows lacking coverage
    - Focus on integration between hooks, store, and components
    - Do NOT assess entire application test coverage
  - [ ] 7.3 Write up to 8 additional strategic tests maximum
    - Focus on end-to-end workflows: e.g., toggling `hintMode` hides all hints, pressing `H` opens help modal with correct context shortcuts
    - Test `comingSoon` shortcuts never fire handlers
    - Test `disabled` flag suppresses all shortcuts
    - Do NOT write comprehensive coverage for all scenarios
  - [ ] 7.4 Run feature-specific tests only
    - Run ONLY tests related to keyboard shortcuts feature (from 1.4, 2.4, 3.7, 5.7, and 7.3)
    - Expected total: approximately 24 tests maximum
    - Do NOT run the entire application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 24 tests total)
- Critical user workflows are covered
- No more than 8 additional tests added
- Testing focused exclusively on keyboard shortcuts feature

## Execution Order

Recommended implementation sequence:
1. **Task Group 1** -- Types, Constants & Zustand Store (foundation, no dependencies)
2. **Task Group 2** -- Hooks (depends on types and constants)
3. **Task Group 3** -- Visual Components (depends on hooks and store)
4. **Task Group 4** -- Private Layout Integration (depends on components)
5. **Task Group 5** -- Context Wiring POS/Profile/Store (depends on global integration)
6. **Task Group 6** -- i18n Translation Keys (depends on all components being wired)
7. **Task Group 7** -- Test Review & Gap Analysis (depends on all groups)
