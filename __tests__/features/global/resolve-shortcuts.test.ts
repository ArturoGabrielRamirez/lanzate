/**
 * Task Group 8 — resolveShortcuts routing and hint array completeness
 *
 * Verifies that product list, order list, and operations sub-list URLs
 * return the new granular hint arrays, and that existing paths are unaffected.
 *
 * Every store and profile route also gets the sidebar hint (Ctrl+B) inserted
 * right before the trailing H hint (or at the end); other routes never get it.
 */

import { describe, it, expect } from 'bun:test'

import { resolveShortcuts } from '@/features/global/components/keyboard-shortcuts/resolve-shortcuts'
import {
  dashboardShortcuts,
  operationsSubListShortcuts,
  orderDetailShortcuts,
  orderListShortcuts,
  productListShortcuts,
  profileBillingShortcuts,
  profileDefaultShortcuts,
  profileMainShortcuts,
  profileSecurityShortcuts,
  SECTION_SIDEBAR_HINT,
  storeNavShortcuts,
  storeOperationsShortcuts,
  storeSettingsShortcuts,
  storesListShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import type { ShortcutEntry } from '@/features/global/types/keyboard-shortcuts.types'

const pos = {
  isCheckoutOpen: false,
  hasCartItems: false,
  hasActiveSearch: false,
  hasSearchResults: false,
}

const withoutSidebarHint = (shortcuts: ShortcutEntry[] | null) =>
  shortcuts?.filter((s) => s !== SECTION_SIDEBAR_HINT)

describe('resolveShortcuts routing', () => {
  it('products path returns productListShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/products', pos)
    expect(withoutSidebarHint(result)).toEqual(productListShortcuts)
  })

  it('orders path (no subsegment) returns orderListShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/orders', pos)
    expect(withoutSidebarHint(result)).toEqual(orderListShortcuts)
  })

  it('orders path with order id returns orderDetailShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/orders/abc123', pos)
    expect(withoutSidebarHint(result)).toEqual(orderDetailShortcuts)
  })

  it('operations path (no subsegment) returns storeOperationsShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/operations', pos)
    expect(withoutSidebarHint(result)).toEqual(storeOperationsShortcuts)
  })

  it('operations/branches path returns operationsSubListShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/operations/branches', pos)
    expect(withoutSidebarHint(result)).toEqual(operationsSubListShortcuts)
  })
})

describe('resolveShortcuts — store sidebar hint', () => {
  /** Inserted before H on every store group, without mutating the shared constant. */
  it.each([
    ['/stores/mystore', storeNavShortcuts],
    ['/stores/mystore/settings/general', storeSettingsShortcuts],
    ['/stores/mystore/products', productListShortcuts],
  ])('adds Ctrl+B before H on %s', (path, group) => {
    const result = resolveShortcuts(path, pos) ?? []

    expect(result).toHaveLength(group.length + 1)
    expect(result[result.length - 2]).toBe(SECTION_SIDEBAR_HINT)
    expect(result[result.length - 1]?.keys).toEqual(['H'])
    expect(group).not.toContain(SECTION_SIDEBAR_HINT)
  })

  /** Outside a store there is no sidebar to collapse. */
  it('does not add the hint outside a store', () => {
    expect(resolveShortcuts('/dashboard', pos)).toBe(dashboardShortcuts)
    expect(resolveShortcuts('/stores', pos)).toBe(storesListShortcuts)
  })
})

describe('resolveShortcuts — profile sidebar hint', () => {
  /** The profile sidebar collapses too, so each profile group gets the hint once, without mutating it. */
  it.each([
    ['/profile', profileMainShortcuts],
    ['/profile/password', profileSecurityShortcuts],
    ['/profile/billing', profileBillingShortcuts],
    ['/profile/settings', profileDefaultShortcuts],
  ])('adds Ctrl+B on %s', (path, group) => {
    const result = resolveShortcuts(path, pos) ?? []

    expect(result).toHaveLength(group.length + 1)
    expect(result.filter((s) => s === SECTION_SIDEBAR_HINT)).toHaveLength(1)
    expect(withoutSidebarHint(result)).toEqual(group)
    expect(group).not.toContain(SECTION_SIDEBAR_HINT)
  })
})
