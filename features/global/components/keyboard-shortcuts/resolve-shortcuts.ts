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
  storeHelpShortcuts,
  storeNavShortcuts,
  storeOperationsShortcuts,
  storeSettingsShortcuts,
  storesListShortcuts,
  typingShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import type { PosState, ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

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
    const afterSubdomain = storeMatch[2] ?? ''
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

  if (/^\/stores\/?$/.test(pathname)) return storesListShortcuts

  return null
}

export { resolveShortcuts }
