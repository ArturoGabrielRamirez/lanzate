# Shortcuts System — Audit & Handoff
_Written 2026-04-23 to brief the next session continuing this work._

---

## Architecture (5 files to know)

| File | Role |
|---|---|
| `features/global/constants/keyboard-shortcuts.ts` | Two things: `KEYBOARD_SHORTCUTS[]` (help-modal registry) + `ShortcutEntry[]` arrays for each page state (status bar hints) |
| `features/global/hooks/use-global-shortcuts.ts` | Layout-level hotkeys active on every private route (A, H, N, D, T, P, I, E, Esc, Ctrl+K) |
| `features/global/hooks/use-keyboard-shortcuts.ts` | Page-specific hotkeys called from individual pages. One hook, `isInPos/Profile/Store/Dashboard` flags gate each group |
| `features/global/components/keyboard-shortcuts/global-shortcuts-status-bar.tsx` | Auto-contextual floating bar. Reads pathname + Zustand POS state → picks the right `ShortcutEntry[]` to display |
| `features/global/stores/keyboard-shortcuts-store.ts` | Zustand: `hintMode` ('bar' \| 'inline' \| 'disabled'), `toggleHintMode()` |

The shortcut hint components (`ShortcutHint`, `InlineShortcut`, `ShortcutBadge`, `WithShortcut`) are in `shortcut-hint.tsx` and self-gate on `hintMode`.

---

## Current Key Assignment Map

### Always active (global)
| Key | Action |
|---|---|
| A | Cycle hint mode (bar → inline → disabled) |
| H | Toggle help dialog |
| N | Navigate → /new-sale (skipped on /stores list) |
| D | Navigate → /dashboard |
| T | Navigate → /stores |
| P | Navigate → /profile |
| I | Toggle language (es/en) |
| E | Toggle theme |
| Esc | Blur focused input |
| Ctrl+K | Global search (prevent default only) |

### POS — idle (no cart, no search)
| Key | Action |
|---|---|
| B | Focus search bar |
| S | Open camera scanner |
| Q | Open store selector |
| W | Open branch selector |
| Physical scanner | Auto-detect chars → add product to cart |

### POS — with cart items
| Key | Action |
|---|---|
| C | Checkout |
| X | Void/clear cart |
| + / = | Quantity up (selected or last item) |
| - | Quantity down |
| ↑ ↓ | Navigate cart items |
| Del | Remove selected item |

### POS — with search results
| Key | Action |
|---|---|
| ↑ ↓ ← → | Navigate search result grid |
| Enter | Add selected result to cart |
| Esc | Exit grid nav (first press) → clear search (second) |

### POS — checkout form (dialog open)
| Key | Action |
|---|---|
| Enter | Confirm checkout |
| Esc | Cancel / close |
| M | Open order-mode selector |
| 1-5 | Switch order mode (direct numeric) |
| + | Add payment row |
| - | Remove last payment row |
| L | Focus modality field |
| B | Focus branch field |
| F | Focus date field |
| C | Focus customer field |
| N | Focus notes field |
| P | Focus payment field |
| U | (address/delivery — check checkout form for current mapping) |

### Profile
| Key | Action |
|---|---|
| 1-5 | Navigate tabs |
| 0 | Go back |
| E | Edit profile (tab 1) |
| A | Change avatar (tab 1) |
| B | Change banner (tab 1) |
| O | Change email (tab 3 security) |
| K | Change password (tab 3 security) |

### Store admin (within a store)
| Key | Action |
|---|---|
| 1-5 | Navigate tabs |
| 0 | Go back to stores list |
| M | Tab: navigation |
| J | Tab: settings |
| R | Tab: help/resources |
| C | Create product (dashboard + products section) |
| F | View all products |
| G | View categories |
| S | Branches |
| L | Employees |
| V | Suppliers |
| U | Purchase orders |
| B | Add branch |
| N | New sale |

### Stores list + Dashboard
| Key | Action |
|---|---|
| 1-5 | Open store N |
| N | New store (stores list) / New sale (dashboard) |

---

## Free / Unassigned Keys

### POS (the most constrained context)
`F`, `G`, `J`, `K`, `O`, `R`, `U`, `V`, `Y`, `Z` — plus all with Alt/Ctrl modifiers.
`V` and `P` are reserved for future "change calculator" and "print receipt" (marked `comingSoon` in the registry).

### Global (all pages)
Modifier combos are mostly free: `Ctrl+Shift+*`, `Alt+*` (Alt+B is used for POS search focus).

---

## What's Marked `comingSoon` (implemented in registry/help modal, handler NOT registered)

| Context | Key | Planned action |
|---|---|---|
| POS | V | Change calculator (vuelto) |
| POS | P | Print receipt |
| Store | X | Create category |
| Store | K | Add employee |
| Store | O | Add supplier |
| Store | Q | New supplier order |
| Store | W | Export history |

---

## What's Missing for Full Keyboard Coverage

### High value, next branch
- **POS fullscreen toggle shortcut** — ~~F key is free in POS~~ **done**: F toggles fullscreen, shortcutKey badge on button
- **Product edit form** — no shortcuts at all; at minimum E=edit, Esc=cancel, Enter=save
- **Order detail page** — no shortcuts
- **POS: select previous sale** — no shortcut to reload/view last order

### Medium value
- **Branch management detail** — no shortcuts
- **Store settings sections** — 1 key only (danger zone), rest unaddressed
- **Notifications page** — no shortcuts

### Low / future
- **cmdk (Ctrl+K) global search** — registered to prevent default but the search dialog itself needs shortcut wiring
- **Billing/subscription pages** — no shortcuts

---

## How to Add a New Shortcut (step by step)

### 1. Check the conflict table above
   Confirm the key is free in the target context. Remember: global keys fire on ALL pages, so avoid letters already used globally (A, H, N, D, T, P, I, E).

### 2. Register the handler
   - **If global** → add `useHotkeys(...)` in `use-global-shortcuts.ts`
   - **If page-specific** → add callback prop to `UseKeyboardShortcutsConfig` in `keyboard-shortcuts.types.ts`, add handler in `use-keyboard-shortcuts.ts`, wire the callback from the page component

### 3. Add to the status-bar hint array
   In `keyboard-shortcuts.ts`, add a `ShortcutEntry` to the appropriate `*Shortcuts` array (e.g. `cartShortcuts`, `checkoutShortcuts`). The `resolveShortcuts()` function in `global-shortcuts-status-bar.tsx` picks the array based on pathname + POS Zustand state.

### 4. Add to the help-modal registry
   In `KEYBOARD_SHORTCUTS[]` in `keyboard-shortcuts.ts`, add a `ShortcutDefinition` with the right `category` and optionally `conditionText`. The help modal renders all entries for the active context.

### 5. Add inline hint to the component (optional, inline mode only)
   Use `shortcutKey="X"` on a `Button`, or wrap any element with `<WithShortcut letter="X">`, or use `<ShortcutBadge letter="X" />` / `<ShortcutHint keys={['X']} />` directly.

---

## Cart Configuration — Integration Notes for Partner's Work

The partner is adding contextual cart configuration (new settings per store profile that show/hide checkout fields). This will affect the **checkout form shortcuts** (the dialog-level shortcut group).

### What could change
- New checkout form fields → new letter shortcuts (L, B, F, C, N, P, U already taken; free: G, J, K, O, R, V, Y, Z)
- Fields made optional/hidden → their shortcut handlers should still be safe to call even if the field isn't rendered (the checkout field focus shortcuts call `.focus()` on an element that may not exist — they already bail silently)
- New modalities or payment methods → may need new 1-5 bindings or new mode-switching shortcuts

### How to avoid conflicts
1. **Before adding any checkout-form letter shortcut**, check the `checkoutShortcuts` array and the handler in `use-keyboard-shortcuts.ts` (checkout form shortcuts are registered by `pos-checkout-form-content.tsx` or similar — check that file)
2. **New contextual fields** should use the same pattern: one letter → focus the field → the field traps subsequent input (no conflict with other shortcuts since `enableOnFormTags: false` on single-letter shortcuts means they don't fire when the field is focused)
3. **If a field becomes conditional** (shown only when a setting is enabled), the shortcut registration should mirror the condition: pass `enabled: fieldIsVisible` to the `useHotkeys` options so it fully deregisters when hidden

### The `U` shortcut in checkout
Currently `U` appears in the `checkoutShortcuts` hint array but check the actual implementation in the checkout form component — it may map to address/delivery or be a placeholder. Verify before adding new uses.

---

## Barcode Scanner — Key Decisions Made This Branch

- `use-physical-barcode-scanner.ts`: capture-phase listener, speculative suppression of first char, 150ms inter-char threshold, 350ms silence-based auto-complete, 50ms post-scan cooldown
- Scan input: hidden `<input data-scan-input>` holds page focus so OS-level keystrokes don't go to browser chrome
- `scanGuard` was removed — redundant because capture+stopPropagation already prevents useHotkeys (bubble phase) from seeing scan chars
- Scan queue in `use-pos-barcode-handler.ts`: IIFE with try/finally ensures `isProcessingRef` always resets even on server-action throws

---

## Files Changed This Branch (shortcuts-related)

```
features/global/hooks/use-global-shortcuts.ts          — removed scanGuard, keeps all hotkey registrations
features/global/hooks/use-keyboard-shortcuts.ts        — all page-specific hotkeys
features/global/constants/keyboard-shortcuts.ts        — registry + status-bar hint arrays
features/global/types/keyboard-shortcuts.types.ts      — all prop/config types
features/global/components/keyboard-shortcuts/         — hint components, status bar, help dialog
features/global/stores/keyboard-shortcuts-store.ts     — hintMode Zustand store
features/global/stores/modal-depth.ts                  — modal depth counter (prevents shortcuts in modals)
features/sales/hooks/use-physical-barcode-scanner.ts   — scanner detection algorithm
features/sales/hooks/use-pos-barcode-handler.ts        — POS-level scan queue + focus management
features/sales/components/pos-cart-items.tsx           — shortcutKey badges on active item
features/sales/components/pos-header.tsx               — ShortcutsToggle in fullscreen
features/sales/components/pos-page-content.tsx         — useKeyboardShortcuts wiring
```
