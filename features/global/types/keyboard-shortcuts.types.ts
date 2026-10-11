// ============================================================
// Keyboard Shortcuts — Types
// ============================================================

import type { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'

/**
 * Controls shortcut hint visibility and whether shortcuts are active.
 * - 'bar'     : shortcuts active, shown only in the floating contextual bar
 * - 'inline'  : shortcuts active, shown inline next to every button/action
 * - 'disabled': shortcuts completely off
 */
export type HintMode = 'bar' | 'inline' | 'disabled'

/** Context category a shortcut belongs to. */
export type ShortcutCategory = 'global' | 'pos' | 'profile' | 'store' | 'dashboard'

/** A single shortcut definition in the registry. */
export interface ShortcutDefinition {
  /** Display key combination, e.g. 'Ctrl+K' or 'C'. Always in the mnemonic language (Spanish). */
  keyCombo: string
  /** i18n key for the description, e.g. 'shortcuts.global.search'. */
  descriptionKey: string
  /** Which context this shortcut belongs to. */
  category: ShortcutCategory
  /** Optional condition text shown in the help modal (e.g. 'Con items en carrito'). */
  conditionText?: string
  /** If true: shown in help modal with 'Próximamente' badge but handler is never registered. */
  comingSoon?: boolean
}

// ============================================================
// Zustand Store
// ============================================================

export interface KeyboardShortcutsStore {
  hintMode: HintMode
  setHintMode: (mode: HintMode) => void
  toggleHintMode: () => void
}

// ============================================================
// Component Props
// ============================================================

export interface KbdChipProps {
  keyLabel: string
  size?: 'sm' | 'md'
  outline?: boolean
}

export interface KeyComboProps {
  keys: string[]
  size?: 'sm' | 'md'
  outline?: boolean
  separator?: '+' | '/'
}

export interface MutedKeyProps {
  label: string
}

export interface MutedKeyGroupProps {
  keys: string[]
  separator?: string
}

export interface CategoryHeadingProps {
  label: string
  hint: string
}

export interface ShortcutListProps {
  shortcuts: ShortcutDefinition[]
  t: ReturnType<typeof useTranslations>
  columns: 1 | 2
}

export interface ShortcutHintProps {
  /** Keys to display, e.g. ['Ctrl', 'K'] or ['C']. */
  keys: string[]
  /** Optional label shown before the key group. */
  label?: string
  /** Badge variant. Defaults to 'secondary'. */
  variant?: 'secondary' | 'outline' | 'default' | 'destructive'
  /** Text size preset. Defaults to 'sm'. */
  size?: 'sm' | 'md'
  /** Extra className forwarded to the wrapper element. */
  className?: string
  /** Override hintMode visibility — renders even when mode is 'disabled'. */
  force?: boolean
  /** How multiple keys are joined. Defaults to '+' (key combo). Use '/' for alternatives. */
  separator?: '+' | '/'
}

export interface InlineShortcutProps {
  /** Keys to display inline next to a button label. */
  keys: string[]
  /** Extra className forwarded to the wrapper. */
  className?: string
}

export interface ShortcutBadgeProps {
  letter: string
  className?: string
}

export interface WithShortcutProps {
  letter: string
  children: ReactNode
  className?: string
}

/**
 * A single hint entry shown in the ShortcutsStatusBar.
 * `separator` controls how multiple keys are joined:
 *   '+' (default) — key combo (e.g. Ctrl+K)
 *   '/' — alternatives (e.g. L / B / F)
 */
export type ShortcutEntry = { keys: string[]; label: string; separator?: '+' | '/' }

/** POS runtime state consumed by resolveShortcuts to pick the correct hint array. */
export type PosState = {
  hasCartItems: boolean
  hasSearchResults: boolean
  isCheckoutOpen: boolean
  hasActiveSearch: boolean
}

export interface ShortcutsToggleProps {
  /** Extra className forwarded to the wrapper div. */
  className?: string
}

export interface KeyboardShortcutsHelpProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Callback when open state changes. */
  onOpenChange: (open: boolean) => void
  /** Which context-specific shortcuts to show alongside global ones. */
  context?: ShortcutCategory
}

// ============================================================
// Hook Config Types
// ============================================================

export interface UseKeyboardShortcutsConfig {
  // ---- Context flags ----
  isInDashboard?: boolean
  onSelectStore?: (index: number) => void

  isInPos?: boolean
  isInProfile?: boolean
  isInStore?: boolean

  // ---- Shared state ----
  hasCartItems?: boolean
  activeProfileTab?: string
  disabled?: boolean

  // ---- POS state ----
  hasSearchResults?: boolean

  // ---- POS callbacks ----
  onCheckout?: () => void
  onScan?: () => void
  onVoidCart?: () => void
  onFocusSearch?: () => void
  onClearSearch?: () => void
  onQuantityChange?: (direction: 'up' | 'down') => void
  onAddSelectedSearchResult?: () => void
  onCartNavUp?: () => void
  onCartNavDown?: () => void
  onRemoveSelected?: () => void
  onSearchNavLeft?: () => void
  onSearchNavRight?: () => void
  onSearchNavUp?: () => void
  onSearchNavDown?: () => void
  onExitGridNav?: () => void
  hasGridSelection?: boolean
  onOpenStoreSelector?: () => void
  onOpenBranchSelector?: () => void
  onToggleFullscreen?: () => void
  onOpenLastOrders?: () => void

  // ---- Profile callbacks ----
  onTabChange?: (tab: number) => void
  onAvatar?: () => void
  onBanner?: () => void
  onEmail?: () => void
  onPassword?: () => void

  // ---- Store callbacks ----
  onSectionChange?: (section: number) => void
}
