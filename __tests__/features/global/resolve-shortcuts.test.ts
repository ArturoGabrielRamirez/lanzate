/**
 * Task Group 8 — resolveShortcuts routing and hint array completeness
 *
 * Verifies that product list, order list, and operations sub-list URLs
 * return the new granular hint arrays, and that existing paths are unaffected.
 *
 * Every store and profile route also gets the sidebar hint (Ctrl+B) inserted
 * right before the trailing H hint (or at the end); other routes never get it.
 *
 * The store pages with a filters dialog get the F hint (FILTERS_HINT) after the two
 * navigation hints; a detail page or a "coming soon" one does not.
 */

import { describe, it, expect } from 'bun:test'

import { resolveShortcuts } from '@/features/global/components/keyboard-shortcuts/resolve-shortcuts'
import {
  dashboardShortcuts,
  FILTERS_HINT,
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

const withFilters = (shortcuts: ShortcutEntry[]) => [...shortcuts.slice(0, 2), FILTERS_HINT, ...shortcuts.slice(2)]

describe('resolveShortcuts routing', () => {
  it('products path returns productListShortcuts with the filters hint', () => {
    const result = resolveShortcuts('/stores/mystore/products', pos)
    expect(withoutSidebarHint(result)).toEqual(withFilters(productListShortcuts))
  })

  it('a product detail returns productListShortcuts without the filters hint', () => {
    const result = resolveShortcuts('/stores/mystore/products/abc123', pos)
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

  it('operations/branches path returns operationsSubListShortcuts with the filters hint', () => {
    const result = resolveShortcuts('/stores/mystore/operations/branches', pos)
    expect(withoutSidebarHint(result)).toEqual(withFilters(operationsSubListShortcuts))
  })

  it.each([
    '/stores/mystore/products/expiry',
    '/stores/mystore/products/expiry/reports',
    '/stores/mystore/products/promotions',
    '/stores/mystore/history',
    '/stores/mystore/analytics',
    '/stores/mystore/analytics/balance',
    '/stores/mystore/operations/employees',
    '/stores/mystore/operations/cash-registers',
  ])('shows the filters hint once on %s', (path) => {
    const result = resolveShortcuts(path, pos) ?? []
    expect(result.filter((entry) => entry.keys[0] === 'F')).toEqual([FILTERS_HINT])
  })

  it.each(['/stores/mystore', '/stores/mystore/operations/suppliers', '/stores/mystore/settings/general'])(
    'has no filters hint on %s',
    (path) => {
      expect((resolveShortcuts(path, pos) ?? []).some((entry) => entry === FILTERS_HINT)).toBe(false)
    },
  )
})

describe('resolveShortcuts — settings letters', () => {
  /** Stage 6b: the bottom bar lists G V L C E O Q Z (K is gone), the same on every settings page. */
  it.each([
    '/stores/mystore/settings/general',
    '/stores/mystore/settings/shipping',
    '/stores/mystore/settings/payments/mp-account',
  ])('%s shows the eight section letters, with E and without K', (path) => {
    const section = (resolveShortcuts(path, pos) ?? []).find((s) => s.label === 'statusBar.section')

    expect(section?.keys).toEqual(['G', 'V', 'L', 'C', 'E', 'O', 'Q', 'Z'])
    expect(section?.keys).not.toContain('K')
  })
})

describe('resolveShortcuts — store sidebar hint', () => {
  /** Inserted before H on every store group, without mutating the shared constant. */
  it.each([
    ['/stores/mystore', storeNavShortcuts],
    ['/stores/mystore/settings/general', storeSettingsShortcuts],
    ['/stores/mystore/products/abc123', productListShortcuts],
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
