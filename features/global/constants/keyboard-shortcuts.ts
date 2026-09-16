import type { ShortcutCategory, ShortcutDefinition, ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

/**
 * Human-readable label for each shortcut category, shown in the help modal.
 */
export const CATEGORY_LABEL: Record<ShortcutCategory, string> = {
  global: 'Siempre activo',
  dashboard: 'Solo en Dashboard',
  pos: 'Solo en Nueva Venta',
  profile: 'Solo en Perfil',
  store: 'Solo en Tienda',
}

// ============================================================
// Status bar hint groups
// Each array defines the hints shown in ShortcutsStatusBar for a given page state.
// ============================================================

const H_HINT: ShortcutEntry = { keys: ['H'], label: 'Ayuda' }

export const checkoutShortcuts: ShortcutEntry[] = [
  { keys: ['Enter'], label: 'Confirmar' },
  { keys: ['1-5'], label: 'Modo' },
  { keys: ['M'], label: 'Tipo orden' },
  { keys: ['+'], label: 'Agregar pago' },
  { keys: ['-'], label: 'Quitar pago' },
  { keys: ['↑', '↓', '←', '→'], label: 'Nav. pagos' },
  { keys: ['L', 'B', 'F', 'C', 'N', 'P', 'U', 'D'], label: 'Campo', separator: '/' },
  { keys: ['Esc'], label: 'Cancelar' },
  H_HINT,
]

export const searchShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓', '←', '→'], label: 'Navegar' },
  { keys: ['Enter'], label: 'Agregar' },
  { keys: ['Esc'], label: 'Volver' },
  { keys: ['B'], label: 'Buscar' },
  H_HINT,
]

export const typingShortcuts: ShortcutEntry[] = [
  { keys: ['Esc'], label: 'Cancelar' },
  { keys: ['Enter'], label: 'Agregar' },
  H_HINT,
]

export const cartShortcuts: ShortcutEntry[] = [
  { keys: ['C'], label: 'Cobrar' },
  { keys: ['+'], label: 'Cant. +' },
  { keys: ['-'], label: 'Cant. -' },
  { keys: ['↑', '↓'], label: 'Navegar' },
  { keys: ['Supr'], label: 'Eliminar' },
  { keys: ['X'], label: 'Anular' },
  { keys: ['B'], label: 'Buscar' },
  { keys: ['Q'], label: 'Tienda' },
  { keys: ['W'], label: 'Sucursal' },
  { keys: ['F'], label: 'Pantalla' },
  H_HINT,
]

export const idleShortcuts: ShortcutEntry[] = [
  { keys: ['B'], label: 'Buscar' },
  { keys: ['S'], label: 'Cámara' },
  { keys: ['Q'], label: 'Tienda' },
  { keys: ['W'], label: 'Sucursal' },
  { keys: ['F'], label: 'Pantalla' },
  H_HINT,
]

export const dashboardShortcuts: ShortcutEntry[] = [
  { keys: ['1-5'], label: 'Abrir tienda' },
  { keys: ['N'], label: 'Nueva venta' },
  H_HINT,
]

export const storeNavShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-8'], label: 'Navegar' },
  { keys: ['C'], label: 'Crear prod.' },
  { keys: ['N'], label: 'Venta' },
  H_HINT,
]

export const storeProductsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-8'], label: 'Navegar' },
  { keys: ['F'], label: 'Todos' },
  { keys: ['G'], label: 'Categorías' },
  { keys: ['C'], label: 'Crear' },
  H_HINT,
]

export const storeOrdersShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-8'], label: 'Navegar' },
  { keys: ['N'], label: 'Nueva venta' },
  H_HINT,
]

export const orderDetailShortcuts: ShortcutEntry[] = [
  { keys: ['P'], label: 'Pago' },
  { keys: ['E'], label: 'Enviar' },
  { keys: ['R'], label: 'Reembolso' },
  { keys: ['I'], label: 'Imprimir' },
  { keys: ['Esc'], label: 'Volver a pedidos' },
  { keys: ['C'], label: 'Copiar referencia' },
  H_HINT,
]

export const storeOperationsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-8'], label: 'Navegar' },
  { keys: ['S'], label: 'Sucursales' },
  { keys: ['L'], label: 'Empleados' },
  { keys: ['V'], label: 'Proveedores' },
  { keys: ['U'], label: 'Órdenes' },
  { keys: ['E'], label: 'Vencimientos' },
  { keys: ['B'], label: 'Agregar' },
  H_HINT,
]

export const storeSettingsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-8'], label: 'Navegar' },
  { keys: ['G', 'C', 'O', 'Q', 'V', 'L', 'Z'], label: 'Sección', separator: '/' },
  { keys: ['Ctrl', 'S'], label: 'Guardar', separator: '+' },
  { keys: ['M'], label: 'Mi Tienda' },
  H_HINT,
]

export const storeHelpShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['M'], label: 'Mi Tienda' },
  { keys: ['1'], label: 'Soporte' },
  H_HINT,
]

// Profile — tab 2: billing sub-nav
export const profileBillingShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-5'], label: 'Navegar' },
  { keys: ['E'], label: 'Editar' },
  { keys: ['S'], label: 'Mi plan' },
  { keys: ['F'], label: 'Historial' },
  H_HINT,
]

// Profile — tab 1: main profile
export const profileMainShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-5'], label: 'Navegar' },
  { keys: ['E'], label: 'Editar' },
  { keys: ['A'], label: 'Avatar' },
  { keys: ['B'], label: 'Banner' },
  { keys: ['C'], label: 'Config.' },
  { keys: ['R'], label: 'Recursos' },
  H_HINT,
]

// Profile — tab 3: security (O = email, K = password)
export const profileSecurityShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-5'], label: 'Navegar' },
  { keys: ['E'], label: 'Editar' },
  { keys: ['O'], label: 'Email' },
  { keys: ['K'], label: 'Contraseña' },
  { keys: ['C'], label: 'Config.' },
  { keys: ['R'], label: 'Recursos' },
  H_HINT,
]

// Profile — all other tabs (notifications, support)
export const profileDefaultShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'Volver' },
  { keys: ['1-5'], label: 'Navegar' },
  { keys: ['E'], label: 'Editar' },
  { keys: ['M'], label: 'Nav.' },
  { keys: ['C'], label: 'Config.' },
  { keys: ['R'], label: 'Recursos' },
  H_HINT,
]

// Stores list page
export const storesListShortcuts: ShortcutEntry[] = [
  { keys: ['1-5'], label: 'Abrir tienda' },
  { keys: ['N'], label: 'Nueva tienda' },
  H_HINT,
]

export const productListShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓'], label: 'Navegar', separator: '/' },
  { keys: ['E'], label: 'Editar' },
  { keys: ['Supr'], label: 'Eliminar' },
  { keys: ['C'], label: 'Crear' },
  { keys: [',', '.'], label: 'Páginas', separator: '/' },
  H_HINT,
]

export const orderListShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓'], label: 'Navegar', separator: '/' },
  { keys: ['Enter'], label: 'Ver detalle' },
  { keys: ['I'], label: 'Imprimir' },
  { keys: ['B'], label: 'Buscar' },
  { keys: ['F'], label: 'Filtrar' },
  { keys: [',', '.'], label: 'Páginas', separator: '/' },
  H_HINT,
]

export const operationsSubListShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓'], label: 'Navegar', separator: '/' },
  { keys: ['E'], label: 'Vencimientos' },
  { keys: ['B'], label: 'Agregar' },
  { keys: [',', '.'], label: 'Páginas', separator: '/' },
  H_HINT,
]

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
    comingSoon: true,
  },
  {
    keyCombo: 'N',
    descriptionKey: 'shortcuts.global.newSale',
    category: 'global',
  },
  {
    keyCombo: 'D',
    descriptionKey: 'shortcuts.global.dashboard',
    category: 'global',
  },
  {
    keyCombo: 'T',
    descriptionKey: 'shortcuts.global.stores',
    category: 'global',
  },
  {
    keyCombo: 'P',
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
    keyCombo: 'Y',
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
    keyCombo: 'M',
    descriptionKey: 'shortcuts.pos.openModeSelector',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: '1-5',
    descriptionKey: 'shortcuts.pos.switchMode',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: '+',
    descriptionKey: 'shortcuts.pos.addPaymentRow',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: '-',
    descriptionKey: 'shortcuts.pos.removePaymentRow',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.pos.checkoutModality',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.pos.checkoutBranch',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.pos.checkoutDate',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.pos.checkoutPaymentFocus',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'U',
    descriptionKey: 'shortcuts.pos.checkoutCustomer',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'D',
    descriptionKey: 'shortcuts.pos.checkoutAddress',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'N',
    descriptionKey: 'shortcuts.pos.checkoutNotes',
    category: 'pos',
    conditionText: 'En formulario de cobro',
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.pos.checkoutPayment',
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
    keyCombo: 'F',
    descriptionKey: 'shortcuts.pos.fullscreen',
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
    keyCombo: 'O',
    descriptionKey: 'shortcuts.profile.email',
    category: 'profile',
    conditionText: 'Tab: Seguridad',
  },
  {
    keyCombo: 'K',
    descriptionKey: 'shortcuts.profile.password',
    category: 'profile',
    conditionText: 'Tab: Seguridad',
  },
  {
    keyCombo: 'S',
    descriptionKey: 'shortcuts.profile.billingPlan',
    category: 'profile',
    conditionText: 'Tab: Facturación',
  },
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.profile.billingHistory',
    category: 'profile',
    conditionText: 'Tab: Facturación',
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
    descriptionKey: 'shortcuts.store.promotions',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '6',
    descriptionKey: 'shortcuts.store.history',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '7',
    descriptionKey: 'shortcuts.store.analytics',
    category: 'store',
    conditionText: 'Tab: Navegación',
  },
  {
    keyCombo: '8',
    descriptionKey: 'shortcuts.store.settingsNav',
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
  // Tab 1 — settings (letter keys navigate the six sections)
  {
    keyCombo: 'G',
    descriptionKey: 'shortcuts.store.settingsGeneral',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.settingsPayments',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'O',
    descriptionKey: 'shortcuts.store.settingsPos',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'Q',
    descriptionKey: 'shortcuts.store.settingsAlerts',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'V',
    descriptionKey: 'shortcuts.store.settingsAppearance',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.store.settingsLegal',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'Z',
    descriptionKey: 'shortcuts.store.settingsDanger',
    category: 'store',
    conditionText: 'Tab: Configuración',
  },
  {
    keyCombo: 'Ctrl+S',
    descriptionKey: 'shortcuts.store.settingsSave',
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
  // ============================================================
  // Store — Products sub-navigation (active when in /products)
  // ============================================================
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.store.productsAll',
    category: 'store',
    conditionText: 'Sección: Productos',
  },
  {
    keyCombo: 'G',
    descriptionKey: 'shortcuts.store.productsCategories',
    category: 'store',
    conditionText: 'Sección: Productos',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.createProduct',
    category: 'store',
    conditionText: 'Dashboard / Productos',
  },
  {
    keyCombo: 'X',
    descriptionKey: 'shortcuts.store.createCategory',
    category: 'store',
    conditionText: 'Sección: Productos',
    comingSoon: true,
  },
  // ============================================================
  // Store — Operations sub-navigation (active when in /operations)
  // ============================================================
  {
    keyCombo: 'S',
    descriptionKey: 'shortcuts.store.operationsBranches',
    category: 'store',
    conditionText: 'Sección: Operaciones',
  },
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.store.operationsEmployees',
    category: 'store',
    conditionText: 'Sección: Operaciones',
  },
  {
    keyCombo: 'V',
    descriptionKey: 'shortcuts.store.operationsSuppliers',
    category: 'store',
    conditionText: 'Sección: Operaciones',
  },
  {
    keyCombo: 'U',
    descriptionKey: 'shortcuts.store.operationsPurchaseOrders',
    category: 'store',
    conditionText: 'Sección: Operaciones',
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.store.addBranch',
    category: 'store',
    conditionText: 'Sección: Operaciones',
  },
  {
    keyCombo: 'K',
    descriptionKey: 'shortcuts.store.addEmployee',
    category: 'store',
    conditionText: 'Sección: Operaciones',
    comingSoon: true,
  },
  {
    keyCombo: 'O',
    descriptionKey: 'shortcuts.store.addSupplier',
    category: 'store',
    conditionText: 'Sección: Operaciones',
    comingSoon: true,
  },
  {
    keyCombo: 'Q',
    descriptionKey: 'shortcuts.store.newSupplierOrder',
    category: 'store',
    conditionText: 'Sección: Operaciones',
    comingSoon: true,
  },
  // ============================================================
  // Store — History
  // ============================================================
  {
    keyCombo: 'W',
    descriptionKey: 'shortcuts.store.exportHistory',
    category: 'store',
    conditionText: 'Sección: Historial',
    comingSoon: true,
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.store.productFormSubmit',
    category: 'store',
    conditionText: 'Formulario de producto',
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.store.branchFormSubmit',
    category: 'store',
    conditionText: 'Formulario de sucursal',
  },
  // Order shortcuts (list + detail): I=imprimir ✓
  // Global I (idioma) is suppressed on all /orders routes via path guard in use-global-shortcuts.ts.
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.store.orderListSearch',
    category: 'store',
    conditionText: 'Lista de pedidos',
  },
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.store.orderListFilter',
    category: 'store',
    conditionText: 'Lista de pedidos',
  },
  {
    keyCombo: 'I',
    descriptionKey: 'shortcuts.store.orderPrint',
    category: 'store',
    conditionText: 'Pedidos (lista y detalle)',
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.store.orderDetailAddPayment',
    category: 'store',
    conditionText: 'Detalle de pedido',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.store.orderDetailDispatch',
    category: 'store',
    conditionText: 'Detalle de pedido',
  },
  {
    keyCombo: 'R',
    descriptionKey: 'shortcuts.store.orderDetailRefund',
    category: 'store',
    conditionText: 'Detalle de pedido',
  },
  {
    keyCombo: 'Esc',
    descriptionKey: 'shortcuts.store.orderDetailBack',
    category: 'store',
    conditionText: 'Detalle de pedido',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.orderDetailCopy',
    category: 'store',
    conditionText: 'Detalle de pedido',
  },
]
