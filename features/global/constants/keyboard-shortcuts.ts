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

const H_HINT: ShortcutEntry = { keys: ['H'], label: 'statusBar.help' }

/**
 * Ctrl/⌘+B collapses the sidebar on every store and profile route, so instead of
 * repeating it in each group below, resolveShortcuts() adds it to whichever
 * group is active inside a store or the profile (right before the H hint).
 */
export const SECTION_SIDEBAR_HINT: ShortcutEntry = { keys: ['Ctrl', 'B'], label: 'statusBar.sidebar', separator: '+' }

/** Key that opens the filters dialog of the page (F = Filtros). */
export const FILTERS_DIALOG_HOTKEY = 'f'

export const checkoutShortcuts: ShortcutEntry[] = [
  { keys: ['Enter'], label: 'statusBar.confirm' },
  { keys: ['1-5'], label: 'statusBar.mode' },
  { keys: ['M'], label: 'statusBar.orderType' },
  { keys: ['+'], label: 'statusBar.addPayment' },
  { keys: ['-'], label: 'statusBar.removePayment' },
  { keys: ['↑', '↓', '←', '→'], label: 'statusBar.navPayments' },
  { keys: ['L', 'B', 'F', 'C', 'N', 'P', 'U', 'D'], label: 'statusBar.field', separator: '/' },
  { keys: ['Esc'], label: 'statusBar.cancel' },
  H_HINT,
]

export const searchShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓', '←', '→'], label: 'statusBar.navigate' },
  { keys: ['Enter'], label: 'statusBar.add' },
  { keys: ['Esc'], label: 'statusBar.back' },
  { keys: ['B'], label: 'statusBar.search' },
  H_HINT,
]

export const typingShortcuts: ShortcutEntry[] = [
  { keys: ['Esc'], label: 'statusBar.cancel' },
  { keys: ['Enter'], label: 'statusBar.add' },
  H_HINT,
]

export const cartShortcuts: ShortcutEntry[] = [
  { keys: ['C'], label: 'statusBar.charge' },
  { keys: ['+'], label: 'statusBar.quantityUp' },
  { keys: ['-'], label: 'statusBar.quantityDown' },
  { keys: ['↑', '↓'], label: 'statusBar.navigate' },
  { keys: ['Supr'], label: 'statusBar.delete' },
  { keys: ['X'], label: 'statusBar.void' },
  { keys: ['B'], label: 'statusBar.search' },
  { keys: ['L'], label: 'statusBar.lastOrders' },
  { keys: ['Q'], label: 'statusBar.store' },
  { keys: ['W'], label: 'statusBar.branch' },
  { keys: ['F'], label: 'statusBar.fullscreen' },
  H_HINT,
]

export const idleShortcuts: ShortcutEntry[] = [
  { keys: ['B'], label: 'statusBar.search' },
  { keys: ['S'], label: 'statusBar.scanner' },
  { keys: ['L'], label: 'statusBar.lastOrders' },
  { keys: ['Q'], label: 'statusBar.store' },
  { keys: ['W'], label: 'statusBar.branch' },
  { keys: ['F'], label: 'statusBar.fullscreen' },
  H_HINT,
]

export const dashboardShortcuts: ShortcutEntry[] = [
  { keys: ['1-5'], label: 'statusBar.openStore' },
  { keys: ['N'], label: 'statusBar.newSale' },
  H_HINT,
]

export const storeNavShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-6'], label: 'statusBar.navigate' },
  { keys: ['G'], label: 'statusBar.guide' },
  { keys: ['C'], label: 'statusBar.createProduct' },
  { keys: ['N'], label: 'statusBar.sale' },
  H_HINT,
]

export const storeProductsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-6'], label: 'statusBar.navigate' },
  { keys: ['O'], label: 'statusBar.all' },
  { keys: ['E'], label: 'statusBar.expiry' },
  { keys: ['T'], label: 'statusBar.expiryReports' },
  { keys: ['P'], label: 'statusBar.promotions' },
  { keys: ['G'], label: 'statusBar.categories' },
  { keys: ['C'], label: 'statusBar.create' },
  H_HINT,
]

export const storeOrdersShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-6'], label: 'statusBar.navigate' },
  { keys: ['N'], label: 'statusBar.newSale' },
  H_HINT,
]

export const orderDetailShortcuts: ShortcutEntry[] = [
  { keys: ['P'], label: 'statusBar.payment' },
  { keys: ['E'], label: 'statusBar.dispatch' },
  { keys: ['R'], label: 'statusBar.refund' },
  { keys: ['I'], label: 'statusBar.print' },
  { keys: ['Esc'], label: 'statusBar.backToOrders' },
  { keys: ['C'], label: 'statusBar.copyRef' },
  H_HINT,
]

export const storeOperationsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-6'], label: 'statusBar.navigate' },
  { keys: ['X'], label: 'statusBar.home' },
  { keys: ['S'], label: 'statusBar.branches' },
  { keys: ['L'], label: 'statusBar.employees' },
  { keys: ['V'], label: 'statusBar.suppliers' },
  { keys: ['U'], label: 'statusBar.orders' },
  { keys: ['C'], label: 'statusBar.cashRegisters' },
  { keys: ['T'], label: 'statusBar.cashShifts' },
  { keys: ['E'], label: 'statusBar.expiry' },
  { keys: ['B'], label: 'statusBar.add' },
  H_HINT,
]

export const storeSettingsShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-6'], label: 'statusBar.navigate' },
  { keys: ['G', 'V', 'L', 'C', 'E', 'O', 'Q', 'Z'], label: 'statusBar.section', separator: '/' },
  { keys: ['Ctrl', 'S'], label: 'statusBar.save', separator: '+' },
  { keys: ['M'], label: 'statusBar.myStore' },
  H_HINT,
]

export const storeHelpShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['M'], label: 'statusBar.myStore' },
  { keys: ['G'], label: 'statusBar.guide' },
  { keys: ['1'], label: 'statusBar.support' },
  H_HINT,
]

// Profile — tab 2: billing sub-nav
export const profileBillingShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-4'], label: 'statusBar.navigate' },
  { keys: ['S'], label: 'statusBar.myPlan' },
  { keys: ['F'], label: 'statusBar.history' },
  H_HINT,
]

// Profile — tab 1: main profile
export const profileMainShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-4'], label: 'statusBar.navigate' },
  { keys: ['A'], label: 'statusBar.avatar' },
  { keys: ['B'], label: 'statusBar.banner' },
  { keys: ['C'], label: 'statusBar.config' },
  { keys: ['R'], label: 'statusBar.resources' },
  H_HINT,
]

// Profile — tab 1 sub-pages: password / email (O = email, K = password)
export const profileSecurityShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-4'], label: 'statusBar.navigate' },
  { keys: ['O'], label: 'statusBar.email' },
  { keys: ['K'], label: 'statusBar.password' },
  { keys: ['C'], label: 'statusBar.config' },
  { keys: ['R'], label: 'statusBar.resources' },
  H_HINT,
]

// Profile — all other tabs (notifications, support)
export const profileDefaultShortcuts: ShortcutEntry[] = [
  { keys: ['0'], label: 'statusBar.back' },
  { keys: ['1-4'], label: 'statusBar.navigate' },
  { keys: ['M'], label: 'statusBar.nav' },
  { keys: ['C'], label: 'statusBar.config' },
  { keys: ['R'], label: 'statusBar.resources' },
  H_HINT,
]

// Stores list page
export const storesListShortcuts: ShortcutEntry[] = [
  { keys: ['1-5'], label: 'statusBar.openStore' },
  { keys: ['N'], label: 'statusBar.newStore' },
  H_HINT,
]

/** F opens the filters dialog of every list page that has one (FiltersDialog). */
export const FILTERS_HINT: ShortcutEntry = { keys: ['F'], label: 'statusBar.filter' }

export const productListShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓'], label: 'statusBar.navigate', separator: '/' },
  { keys: ['E'], label: 'statusBar.edit' },
  { keys: ['Supr'], label: 'statusBar.delete' },
  { keys: ['C'], label: 'statusBar.create' },
  { keys: [',', '.'], label: 'statusBar.pages', separator: '/' },
  H_HINT,
]

export const orderListShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓'], label: 'statusBar.navigate', separator: '/' },
  { keys: ['Enter'], label: 'statusBar.viewDetail' },
  { keys: ['I'], label: 'statusBar.print' },
  { keys: ['B'], label: 'statusBar.search' },
  FILTERS_HINT,
  { keys: [',', '.'], label: 'statusBar.pages', separator: '/' },
  H_HINT,
]

export const operationsSubListShortcuts: ShortcutEntry[] = [
  { keys: ['↑', '↓'], label: 'statusBar.navigate', separator: '/' },
  { keys: ['E'], label: 'statusBar.expiry' },
  { keys: ['B'], label: 'statusBar.add' },
  { keys: [',', '.'], label: 'statusBar.pages', separator: '/' },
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
    conditionText: 'conditions.withCartItems',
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
    conditionText: 'conditions.withCartItems',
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
    conditionText: 'conditions.withCartItems',
  },
  {
    keyCombo: '-',
    descriptionKey: 'shortcuts.pos.quantityDown',
    category: 'pos',
    conditionText: 'conditions.withCartItems',
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.pos.addSelectedResult',
    category: 'pos',
    conditionText: 'conditions.withSearchResults',
  },
  {
    keyCombo: '←',
    descriptionKey: 'shortcuts.pos.searchNavLeft',
    category: 'pos',
    conditionText: 'conditions.withSearchResults',
  },
  {
    keyCombo: '→',
    descriptionKey: 'shortcuts.pos.searchNavRight',
    category: 'pos',
    conditionText: 'conditions.withSearchResults',
  },
  {
    keyCombo: '↑',
    descriptionKey: 'shortcuts.pos.searchNavUp',
    category: 'pos',
    conditionText: 'conditions.withSearchResults',
  },
  {
    keyCombo: '↓',
    descriptionKey: 'shortcuts.pos.searchNavDown',
    category: 'pos',
    conditionText: 'conditions.withSearchResults',
  },
  {
    keyCombo: '↑',
    descriptionKey: 'shortcuts.pos.cartNavUp',
    category: 'pos',
    conditionText: 'conditions.noActiveSearch',
  },
  {
    keyCombo: '↓',
    descriptionKey: 'shortcuts.pos.cartNavDown',
    category: 'pos',
    conditionText: 'conditions.noActiveSearch',
  },
  {
    keyCombo: 'Delete',
    descriptionKey: 'shortcuts.pos.removeSelected',
    category: 'pos',
    conditionText: 'conditions.withCartItems',
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.pos.confirmCheckout',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'M',
    descriptionKey: 'shortcuts.pos.openModeSelector',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: '1-5',
    descriptionKey: 'shortcuts.pos.switchMode',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: '+',
    descriptionKey: 'shortcuts.pos.addPaymentRow',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: '-',
    descriptionKey: 'shortcuts.pos.removePaymentRow',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.pos.checkoutModality',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.pos.checkoutBranch',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.pos.checkoutDate',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.pos.checkoutPaymentFocus',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'U',
    descriptionKey: 'shortcuts.pos.checkoutCustomer',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'D',
    descriptionKey: 'shortcuts.pos.checkoutAddress',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'N',
    descriptionKey: 'shortcuts.pos.checkoutNotes',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.pos.checkoutPayment',
    category: 'pos',
    conditionText: 'conditions.inCheckoutForm',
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
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.pos.lastOrders',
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
    keyCombo: 'A',
    descriptionKey: 'shortcuts.profile.avatar',
    category: 'profile',
    conditionText: 'conditions.tabProfile',
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.profile.banner',
    category: 'profile',
    conditionText: 'conditions.tabProfile',
  },
  {
    keyCombo: 'O',
    descriptionKey: 'shortcuts.profile.email',
    category: 'profile',
    conditionText: 'conditions.tabProfile',
  },
  {
    keyCombo: 'K',
    descriptionKey: 'shortcuts.profile.password',
    category: 'profile',
    conditionText: 'conditions.tabProfile',
  },
  {
    keyCombo: 'S',
    descriptionKey: 'shortcuts.profile.billingPlan',
    category: 'profile',
    conditionText: 'conditions.tabBilling',
  },
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.profile.billingHistory',
    category: 'profile',
    conditionText: 'conditions.tabBilling',
  },
  {
    keyCombo: 'Ctrl+B',
    descriptionKey: 'shortcuts.profile.toggleSidebar',
    category: 'profile',
  },

  // ============================================================
  // Store shortcuts (active inside a store dashboard page)
  // ============================================================
  // Tab 0 — main navigation
  {
    keyCombo: '1',
    descriptionKey: 'shortcuts.store.myStore',
    category: 'store',
    conditionText: 'conditions.tabNav',
  },
  {
    keyCombo: '2',
    descriptionKey: 'shortcuts.store.products',
    category: 'store',
    conditionText: 'conditions.tabNav',
  },
  {
    keyCombo: '3',
    descriptionKey: 'shortcuts.store.orders',
    category: 'store',
    conditionText: 'conditions.tabNav',
  },
  {
    keyCombo: '4',
    descriptionKey: 'shortcuts.store.history',
    category: 'store',
    conditionText: 'conditions.tabNav',
  },
  {
    keyCombo: '5',
    descriptionKey: 'shortcuts.store.analytics',
    category: 'store',
    conditionText: 'conditions.tabNav',
  },
  {
    keyCombo: '6',
    descriptionKey: 'shortcuts.store.settingsNav',
    category: 'store',
    conditionText: 'conditions.tabNav',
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
  // Tab 1 — settings (letter keys navigate the eight sections, same order as the sidebar)
  {
    keyCombo: 'G',
    descriptionKey: 'shortcuts.store.settingsGeneral',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'V',
    descriptionKey: 'shortcuts.store.settingsAppearance',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.store.settingsLegal',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.settingsPayments',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.store.settingsShipping',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'O',
    descriptionKey: 'shortcuts.store.settingsPos',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'Q',
    descriptionKey: 'shortcuts.store.settingsAlerts',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'Z',
    descriptionKey: 'shortcuts.store.settingsDanger',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'Ctrl+S',
    descriptionKey: 'shortcuts.store.settingsSave',
    category: 'store',
    conditionText: 'conditions.tabSettings',
  },
  {
    keyCombo: 'Ctrl+B',
    descriptionKey: 'shortcuts.store.toggleSidebar',
    category: 'store',
  },
  // Guide (available from any store context except settings/products)
  {
    keyCombo: 'G',
    descriptionKey: 'shortcuts.store.guide',
    category: 'store',
  },
  // Tab 2 — help
  {
    keyCombo: '1',
    descriptionKey: 'shortcuts.store.support',
    category: 'store',
    conditionText: 'conditions.tabResources',
  },
  // ============================================================
  // Store — Products sub-navigation (active when in /products)
  // ============================================================
  {
    keyCombo: 'O',
    descriptionKey: 'shortcuts.store.productsAll',
    category: 'store',
    conditionText: 'conditions.sectionProducts',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.store.productsExpiry',
    category: 'store',
    conditionText: 'conditions.sectionProducts',
  },
  {
    keyCombo: 'T',
    descriptionKey: 'shortcuts.store.productsExpiryReports',
    category: 'store',
    conditionText: 'conditions.sectionProducts',
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.store.productsPromotions',
    category: 'store',
    conditionText: 'conditions.sectionProducts',
  },
  {
    keyCombo: 'G',
    descriptionKey: 'shortcuts.store.productsCategories',
    category: 'store',
    conditionText: 'conditions.sectionProducts',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.createProduct',
    category: 'store',
    conditionText: 'conditions.dashboardOrProducts',
  },
  {
    keyCombo: 'X',
    descriptionKey: 'shortcuts.store.createCategory',
    category: 'store',
    conditionText: 'conditions.sectionProducts',
    comingSoon: true,
  },
  // ============================================================
  // Store — Operations sub-navigation (active when in /operations)
  // ============================================================
  {
    keyCombo: 'X',
    descriptionKey: 'shortcuts.store.operationsHome',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'S',
    descriptionKey: 'shortcuts.store.operationsBranches',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'L',
    descriptionKey: 'shortcuts.store.operationsEmployees',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'V',
    descriptionKey: 'shortcuts.store.operationsSuppliers',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'U',
    descriptionKey: 'shortcuts.store.operationsPurchaseOrders',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.operationsCashRegisters',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'T',
    descriptionKey: 'shortcuts.store.operationsCashShifts',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.store.operationsExpiry',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.store.addBranch',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'I',
    descriptionKey: 'shortcuts.store.addEmployee',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
  },
  {
    keyCombo: 'O',
    descriptionKey: 'shortcuts.store.addSupplier',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
    comingSoon: true,
  },
  {
    keyCombo: 'Q',
    descriptionKey: 'shortcuts.store.newSupplierOrder',
    category: 'store',
    conditionText: 'conditions.sectionOperations',
    comingSoon: true,
  },
  // ============================================================
  // Store — History
  // ============================================================
  {
    keyCombo: 'W',
    descriptionKey: 'shortcuts.store.exportHistory',
    category: 'store',
    conditionText: 'conditions.sectionHistory',
    comingSoon: true,
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.store.productFormSubmit',
    category: 'store',
    conditionText: 'conditions.productForm',
  },
  {
    keyCombo: 'Enter',
    descriptionKey: 'shortcuts.store.branchFormSubmit',
    category: 'store',
    conditionText: 'conditions.branchForm',
  },
  // Order shortcuts (list + detail): I=imprimir ✓
  // Global I (idioma) is suppressed on all /orders routes via path guard in use-global-shortcuts.ts.
  {
    keyCombo: 'B',
    descriptionKey: 'shortcuts.store.orderListSearch',
    category: 'store',
    conditionText: 'conditions.orderList',
  },
  {
    keyCombo: 'F',
    descriptionKey: 'shortcuts.store.openFilters',
    category: 'store',
    conditionText: 'conditions.listWithFilters',
  },
  {
    keyCombo: 'I',
    descriptionKey: 'shortcuts.store.orderPrint',
    category: 'store',
    conditionText: 'conditions.ordersListAndDetail',
  },
  {
    keyCombo: 'P',
    descriptionKey: 'shortcuts.store.orderDetailAddPayment',
    category: 'store',
    conditionText: 'conditions.orderDetail',
  },
  {
    keyCombo: 'E',
    descriptionKey: 'shortcuts.store.orderDetailDispatch',
    category: 'store',
    conditionText: 'conditions.orderDetail',
  },
  {
    keyCombo: 'R',
    descriptionKey: 'shortcuts.store.orderDetailRefund',
    category: 'store',
    conditionText: 'conditions.orderDetail',
  },
  {
    keyCombo: 'Esc',
    descriptionKey: 'shortcuts.store.orderDetailBack',
    category: 'store',
    conditionText: 'conditions.orderDetail',
  },
  {
    keyCombo: 'C',
    descriptionKey: 'shortcuts.store.orderDetailCopy',
    category: 'store',
    conditionText: 'conditions.orderDetail',
  },
]
