import {
  cartShortcuts,
  checkoutShortcuts,
  dashboardShortcuts,
  FILTERS_HINT,
  idleShortcuts,
  operationsSubListShortcuts,
  orderDetailShortcuts,
  orderListShortcuts,
  productListShortcuts,
  profileBillingShortcuts,
  profileDefaultShortcuts,
  profileMainShortcuts,
  profileSecurityShortcuts,
  searchShortcuts,
  SECTION_SIDEBAR_HINT,
  storeHelpShortcuts,
  storeNavShortcuts,
  storeOperationsShortcuts,
  storeSettingsShortcuts,
  storesListShortcuts,
  typingShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import type { PosState, ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

/** Inserts the sidebar hint (Ctrl+B) before the trailing H (help) hint (store and profile routes). */
function withSidebarHint(shortcuts: ShortcutEntry[]): ShortcutEntry[] {
  const last = shortcuts[shortcuts.length - 1]
  if (last?.keys[0] === 'H') return [...shortcuts.slice(0, -1), SECTION_SIDEBAR_HINT, last]
  return [...shortcuts, SECTION_SIDEBAR_HINT]
}

/**
 * Store pages whose filter row has a FiltersDialog (F opens it), by their path after the
 * subdomain: the product, batch, report and promotion lists, orders, history, analytics
 * and its balance, branches, employees and cash registers.
 */
const FILTER_PAGES = [
  /^products$/,
  /^products\/expiry(\/reports)?$/,
  /^products\/promotions$/,
  /^orders$/,
  /^history$/,
  /^analytics(\/balance)?$/,
  /^operations\/(branches|employees|cash-registers)$/,
]

/** Adds the F (filters) hint after the navigation hints when the page has a filters dialog. */
function withFiltersHint(shortcuts: ShortcutEntry[], path: string): ShortcutEntry[] {
  if (!FILTER_PAGES.some((page) => page.test(path))) return shortcuts
  if (shortcuts.some((entry) => entry.keys[0] === 'F')) return shortcuts
  return [...shortcuts.slice(0, 2), FILTERS_HINT, ...shortcuts.slice(2)]
}

function resolveStoreShortcuts(afterSubdomain: string): ShortcutEntry[] {
  const path = afterSubdomain.replace(/^\//, '').replace(/\/$/, '')
  return withFiltersHint(resolveStoreSectionShortcuts(path), path)
}

function resolveStoreSectionShortcuts(path: string): ShortcutEntry[] {
  const [segment = '', subsegment = ''] = path.split('/')
  if (segment === 'settings') return storeSettingsShortcuts
  if (['support', 'docs', 'feedback'].includes(segment)) return storeHelpShortcuts
  if (segment === 'products') return productListShortcuts
  if (segment === 'operations') return subsegment ? operationsSubListShortcuts : storeOperationsShortcuts
  if (segment === 'orders') return subsegment ? orderDetailShortcuts : orderListShortcuts
  return storeNavShortcuts
}

function resolveProfileShortcuts(afterProfile: string): ShortcutEntry[] {
  const segment = afterProfile.replace(/^\//, '').split('/')[0] ?? ''
  if (segment === 'password' || segment === 'email') return profileSecurityShortcuts
  if (segment === 'billing') return profileBillingShortcuts
  if (segment === '' || !segment) return profileMainShortcuts
  return profileDefaultShortcuts
}

function resolveShortcuts(pathname: string, pos: PosState): ShortcutEntry[] | null {
  if (pathname.includes('/dashboard')) return dashboardShortcuts

  if (pathname.includes('/new-sale')) {
    if (pos.isCheckoutOpen) return checkoutShortcuts
    if (pos.hasSearchResults) return searchShortcuts
    if (pos.hasActiveSearch) return typingShortcuts
    if (pos.hasCartItems) return cartShortcuts
    return idleShortcuts
  }

  if (pathname.includes('/profile')) {
    return withSidebarHint(resolveProfileShortcuts(pathname.split('/profile')[1] ?? ''))
  }

  const storeMatch = pathname.match(/\/stores\/([^/]+)(.*)/)
  if (storeMatch) {
    return withSidebarHint(resolveStoreShortcuts(storeMatch[2] ?? ''))
  }

  if (/^\/stores\/?$/.test(pathname)) return storesListShortcuts

  return null
}

export { resolveShortcuts }
