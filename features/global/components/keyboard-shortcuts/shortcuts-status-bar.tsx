'use client'

import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { ShortcutsStatusBarProps } from '@/features/global/types/keyboard-shortcuts.types'

type ShortcutEntry = { keys: string[]; label: string }

// H is always pinned at the end as the help anchor
const H_HINT: ShortcutEntry = { keys: ['H'], label: 'Ayuda' }

// Checkout dialog open
const checkoutShortcuts: ShortcutEntry[] = [
  { keys: ['Enter'], label: 'Confirmar' },
  { keys: ['Alt', '1-5'], label: 'Tipo de orden' },
  { keys: ['Alt', 'Enter'], label: 'Agregar pago' },
  { keys: ['Esc'], label: 'Cancelar' },
  H_HINT,
]

// Search results visible
const searchShortcuts: ShortcutEntry[] = [
  { keys: ['↓'], label: 'Navegar' },
  { keys: ['Enter'], label: 'Agregar' },
  { keys: ['Esc'], label: 'Volver' },
  { keys: ['B'], label: 'Buscar' },
  H_HINT,
]

// User is typing but results haven't appeared yet (loading or empty)
const typingShortcuts: ShortcutEntry[] = [
  { keys: ['Esc'], label: 'Cancelar búsqueda' },
  { keys: ['Enter'], label: 'Agregar' },
  H_HINT,
]

// Cart has items, no active search
const cartShortcuts: ShortcutEntry[] = [
  { keys: ['C'], label: 'Cobrar' },
  { keys: ['+'], label: 'Cant. +' },
  { keys: ['-'], label: 'Cant. -' },
  { keys: ['↑', '↓'], label: 'Navegar' },
  { keys: ['Del'], label: 'Eliminar' },
  { keys: ['X'], label: 'Anular' },
  H_HINT,
]

// Empty state
const idleShortcuts: ShortcutEntry[] = [
  { keys: ['B'], label: 'Buscar' },
  { keys: ['S'], label: 'Cámara' },
  H_HINT,
]

const dashboardShortcuts: ShortcutEntry[] = [
  { keys: ['1-5'], label: 'Abrir tienda' },
  { keys: ['Alt', 'N'], label: 'Nueva venta' },
  H_HINT,
]

// Store — tab 0: main navigation
const storeNavShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-5'], label: 'Navegar' },
  { keys: ['J'], label: 'Ajustes' },
  { keys: ['R'], label: 'Recursos' },
  H_HINT,
]

// Store — tab 1: settings
const storeSettingsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['M'], label: 'Mi Tienda' },
  { keys: ['1'], label: 'Peligro' },
  H_HINT,
]

// Store — tab 2: help/resources
const storeHelpShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['M'], label: 'Mi Tienda' },
  { keys: ['1'], label: 'Soporte' },
  H_HINT,
]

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
