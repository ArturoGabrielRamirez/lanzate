'use client'

import {
  cartShortcuts,
  checkoutShortcuts,
  dashboardShortcuts,
  idleShortcuts,
  searchShortcuts,
  storeHelpShortcuts,
  storeNavShortcuts,
  storeSettingsShortcuts,
  typingShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { ShortcutEntry, ShortcutsStatusBarProps } from '@/features/global/types/keyboard-shortcuts.types'

/**
 * ShortcutsStatusBar
 *
 * Floating contextual bar — only visible in 'bar' mode.
 * Updates dynamically based on the current page state.
 * In 'disabled' mode renders a minimal re-enable indicator.
 * Hidden on mobile.
 */
function ShortcutsStatusBar({
  hasCartItems = false,
  hasSearchResults = false,
  isCheckoutOpen = false,
  isDashboard = false,
  hasActiveSearch = false,
  isStore = false,
  storeActiveTab = 0,
}: ShortcutsStatusBarProps) {
  const { hintMode } = useKeyboardShortcutsStore()

  // Disabled mode: corner indicator so users can re-enable
  if (hintMode === 'disabled') {
    return (
      <div className="fixed bottom-4 right-4 z-[300] hidden lg:flex">
        <div className="bg-background/70 border border-border/40 shadow-sm rounded-full px-3 py-1.5 flex items-center gap-2 backdrop-blur-md">
          <ShortcutHint keys={['A']} label="Atajos off ·" variant="outline" size="sm" force />
        </div>
      </div>
    )
  }

  // Inline mode: shortcuts are shown next to their buttons; only show H anchor
  if (hintMode === 'inline') {
    return (
      <div className="fixed bottom-4 right-4 z-[300] hidden lg:flex">
        <div className="bg-background/70 border border-border/40 shadow-sm rounded-full px-3 py-1.5 flex items-center gap-2 backdrop-blur-md">
          <span className="text-xs text-muted-foreground">Atajos visibles</span>
          <span className="border-l border-border/40 pl-2">
            <ShortcutHint keys={['H']} label="Ayuda" variant="outline" size="sm" force />
          </span>
        </div>
      </div>
    )
  }

  // Bar mode: show contextual shortcut hints
  let activeShortcuts: ShortcutEntry[]
  if (isStore) {
    if (storeActiveTab === 1) activeShortcuts = storeSettingsShortcuts
    else if (storeActiveTab === 2) activeShortcuts = storeHelpShortcuts
    else activeShortcuts = storeNavShortcuts
  } else if (isDashboard) {
    activeShortcuts = dashboardShortcuts
  } else if (isCheckoutOpen) {
    activeShortcuts = checkoutShortcuts
  } else if (hasSearchResults) {
    activeShortcuts = searchShortcuts
  } else if (hasActiveSearch) {
    activeShortcuts = typingShortcuts
  } else if (hasCartItems) {
    activeShortcuts = cartShortcuts
  } else {
    activeShortcuts = idleShortcuts
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[300] hidden lg:flex">
      <div className="bg-background/60 border border-border/30 shadow-md rounded-full px-4 py-2 flex items-center gap-3 backdrop-blur-md">
        <span className="text-xs text-muted-foreground/70 shrink-0 border-r border-border/30 pr-3">
          Atajos:
        </span>
        {activeShortcuts.map((shortcut, index) => (
          <ShortcutHint
            key={index}
            keys={shortcut.keys}
            label={shortcut.label}
            variant="outline"
            size="sm"
            force
          />
        ))}
      </div>
    </div>
  )
}

export { ShortcutsStatusBar }
