import {
  cartShortcuts,
  checkoutShortcuts,
  dashboardShortcuts,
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
  STORE_SIDEBAR_HINT,
  storeHelpShortcuts,
  storeNavShortcuts,
  storeOperationsShortcuts,
  storeSettingsShortcuts,
  storesListShortcuts,
  typingShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import type { PosState, ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

/** Inserts the store sidebar hint (Ctrl+B) before the trailing H (help) hint. */
function withStoreSidebarHint(shortcuts: ShortcutEntry[]): ShortcutEntry[] {
  const last = shortcuts[shortcuts.length - 1]
  if (last?.keys[0] === 'H') return [...shortcuts.slice(0, -1), STORE_SIDEBAR_HINT, last]
  return [...shortcuts, STORE_SIDEBAR_HINT]
}

function resolveStoreShortcuts(afterSubdomain: string): ShortcutEntry[] {
  const segment = afterSubdomain.replace(/^\//, '').split('/')[0] ?? ''
  if (segment === 'settings') return storeSettingsShortcuts
  if (['support', 'docs', 'feedback'].includes(segment)) return storeHelpShortcuts
  if (segment === 'products') return productListShortcuts
  if (segment === 'operations') {
    const subsegment = afterSubdomain.replace(/^\//, '').split('/')[1] ?? ''
    return subsegment ? operationsSubListShortcuts : storeOperationsShortcuts
  }
  if (segment === 'orders') {
    const subsegment = afterSubdomain.replace(/^\//, '').split('/')[1] ?? ''
    return subsegment ? orderDetailShortcuts : orderListShortcuts
  }
  return storeNavShortcuts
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
    const afterProfile = pathname.split('/profile')[1] ?? ''
    const segment = afterProfile.replace(/^\//, '').split('/')[0] ?? ''
    if (segment === 'password' || segment === 'email') return profileSecurityShortcuts
    if (segment === 'billing') return profileBillingShortcuts
    if (segment === '' || !segment) return profileMainShortcuts
    return profileDefaultShortcuts
  }

  const storeMatch = pathname.match(/\/stores\/([^/]+)(.*)/)
  if (storeMatch) {
    return withStoreSidebarHint(resolveStoreShortcuts(storeMatch[2] ?? ''))
  }

  if (/^\/stores\/?$/.test(pathname)) return storesListShortcuts

  return null
}

export { resolveShortcuts }
