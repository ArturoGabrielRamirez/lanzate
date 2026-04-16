import type { ShortcutDefinition } from '@/features/global/types/keyboard-shortcuts.types'

/**
 * Central registry of all keyboard shortcut definitions.
 *
 * Rules:
 * - `keyCombo` is always in Spanish mnemonics and never translated.
 * - `descriptionKey` maps to the `shortcuts` i18n namespace.
 * - `comingSoon: true` shortcuts appear in the help modal but handlers are never registered.
 */
export const KEYBOARD_SHORTCUTS: ShortcutDefinition[] = [
  // ============================================================
  // Global shortcuts (always available across all private routes)
  // ============================================================
  {
    keyCombo: 'Ctrl+K',
    descriptionKey: 'shortcuts.global.search',
    category: 'global',
  },
  {
    keyCombo: 'Alt+N',
    descriptionKey: 'shortcuts.global.newSale',
    category: 'global',
  },
  {
    keyCombo: 'Alt+D',
    descriptionKey: 'shortcuts.global.dashboard',
    category: 'global',
  },
  {
    keyCombo: 'Alt+T',
    descriptionKey: 'shortcuts.global.stores',
    category: 'global',
  },
  {
    keyCombo: 'Alt+P',
    descriptionKey: 'shortcuts.global.profile',
    category: 'global',
  },
  {
    keyCombo: 'H',
    descriptionKey: 'shortcuts.global.help',
    category: 'global',
  },
  {
    keyCombo: 'A',
    descriptionKey: 'shortcuts.global.toggle',
    category: 'global',
  },
  {
    keyCombo: 'I',
    descriptionKey: 'shortcuts.global.language',
    category: 'global',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.global.theme',
    category: 'global',
  },

  // ============================================================
  // Dashboard shortcuts (active on /dashboard)
  // ============================================================
  {
    keyCombo: '1-5',
    descriptionKey: 'shortcuts.dashboard.selectStore',
    category: 'dashboard',
  },

  // ============================================================
  // POS shortcuts (only active inside the POS / new-sale page)
  // ============================================================
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.pos.checkout',
    category: 'pos',
    conditionText: 'Con items en carrito',
  },
  {
    keyCombo: 'S',
    descriptionKey: 'shortcuts.pos.scanner',
    category: 'pos',
  },
  {
    keyCombo: 'X',
    descriptionKey: 'shortcuts.pos.void',
    category: 'pos',
    conditionText: 'Con items en carrito',
  },
  {
    keyCombo: 'Alt+B',
    descriptionKey: 'shortcuts.pos.focusSearch',
    category: 'pos',
  },
  {
    keyCombo: 'Esc',
    descriptionKey: 'shortcuts.pos.clearSearch',
    category: 'pos',
  },
  {
    keyCombo: '+',
    descriptionKey: 'shortcuts.pos.quantityUp',
    category: 'pos',
    conditionText: 'Con items en carrito',
  },
  {
    keyCombo: '-',
    descriptionKey: 'shortcuts.pos.quantityDown',
    category: 'pos',
    conditionText: 'Con items en carrito',
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.pos.addSelectedResult',
    category: 'pos',
    conditionText: 'Con resultados de búsqueda',
  },
  {
    keyCombo: '←',
    descriptionKey: 'shortcuts.pos.searchNavLeft',
    category: 'pos',
    conditionText: 'Con resultados de búsqueda',
  },
  {
    keyCombo: '→',
    descriptionKey: 'shortcuts.pos.searchNavRight',
    category: 'pos',
    conditionText: 'Con resultados de búsqueda',
  },
  {
    keyCombo: '↑',
    descriptionKey: 'shortcuts.pos.searchNavUp',
    category: 'pos',
    conditionText: 'Con resultados de búsqueda',
  },
  {
    keyCombo: '↓',
    descriptionKey: 'shortcuts.pos.searchNavDown',
    category: 'pos',
    conditionText: 'Con resultados de búsqueda',
  },
  {
    keyCombo: '↑',
    descriptionKey: 'shortcuts.pos.cartNavUp',
    category: 'pos',
    conditionText: 'Sin búsqueda activa',
  },
  {
    keyCombo: '↓',
    descriptionKey: 'shortcuts.pos.cartNavDown',
    category: 'pos',
    conditionText: 'Sin búsqueda activa',
  },
  {
    keyCombo: 'Delete',
    descriptionKey: 'shortcuts.pos.removeSelected',
    category: 'pos',
    conditionText: 'Con items en carrito',
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.pos.confirmCheckout',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'Alt+1-5',
    descriptionKey: 'shortcuts.pos.switchMode',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'Alt+Enter',
    descriptionKey: 'shortcuts.pos.addPaymentRow',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  // Coming soon POS shortcuts
  {
    keyCombo: 'V',
    descriptionKey: 'shortcuts.pos.change',
    category: 'pos',
    comingSoon: true,
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.pos.print',
    category: 'pos',
    comingSoon: true,
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.pos.usbScanner',
    category: 'pos',
  },
  {
    keyCombo: 'Q',
    descriptionKey: 'shortcuts.pos.storeSelector',
    category: 'pos',
  },
  {
    keyCombo: 'W',
    descriptionKey: 'shortcuts.pos.branchSelector',
    category: 'pos',
  },

  // ============================================================
  // Profile shortcuts (active on the /profile page)
  // ============================================================
  {
    keyCombo: '1',
    descriptionKey: 'shortcuts.profile.tab1',
    category: 'profile',
  },
  {
    keyCombo: '2',
    descriptionKey: 'shortcuts.profile.tab2',
    category: 'profile',
  },
  {
    keyCombo: '3',
    descriptionKey: 'shortcuts.profile.tab3',
    category: 'profile',
  },
  {
    keyCombo: '4',
    descriptionKey: 'shortcuts.profile.tab4',
    category: 'profile',
  },
  {
    keyCombo: '5',
    descriptionKey: 'shortcuts.profile.tab5',
    category: 'profile',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.profile.edit',
    category: 'profile',
    conditionText: 'Tab: Perfil',
  },
  {
    keyCombo: 'A',
    descriptionKey: 'shortcuts.profile.avatar',
    category: 'profile',
    conditionText: 'Tab: Perfil',
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.profile.banner',
    category: 'profile',
    conditionText: 'Tab: Perfil',
  },
  {
    keyCombo: 'M',
    descriptionKey: 'shortcuts.profile.email',
    category: 'profile',
    conditionText: 'Tab: Seguridad',
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.profile.password',
    category: 'profile',
    conditionText: 'Tab: Seguridad',
  },

  // ============================================================
  // Store shortcuts (active inside a store dashboard page)
  // ============================================================
  // Tab 0 — main navigation
  {
    keyCombo: '1',
    descriptionKey: 'shortcuts.store.dashboard',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '2',
    descriptionKey: 'shortcuts.store.products',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '3',
    descriptionKey: 'shortcuts.store.orders',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '4',
    descriptionKey: 'shortcuts.store.operations',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '5',
    descriptionKey: 'shortcuts.store.history',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  // Tab switching + back
  {
    keyCombo: '0',
    descriptionKey: 'shortcuts.store.back',
    category: 'store',
  },
  {
    keyCombo: 'M',
    descriptionKey: 'shortcuts.store.tabNav',
    category: 'store',
  },
  {
    keyCombo: 'J',
    descriptionKey: 'shortcuts.store.tabSettings',
    category: 'store',
  },
  {
    keyCombo: 'R',
    descriptionKey: 'shortcuts.store.tabHelp',
    category: 'store',
  },
  // Tab 1 — settings
  {
    keyCombo: '1',
    descriptionKey: 'shortcuts.store.danger',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  // Tab 2 — help
  {
    keyCombo: '1',
    descriptionKey: 'shortcuts.store.support',
    category: 'store',
    conditionText: 'Tab: Recursos',
  },
]
