/**
 * Task Group 8 — resolveShortcuts routing and hint array completeness (5 tests)
 *
 * Verifies that product list, order list, and operations sub-list URLs
 * return the new granular hint arrays, and that existing paths are unaffected.
 */

import { describe, it, expect } from 'bun:test'

import {
  operationsSubListShortcuts,
  orderDetailShortcuts,
  orderListShortcuts,
  productListShortcuts,
  storeOperationsShortcuts,
} from '@/features/global/constants/keyboard-shortcuts'
import { resolveShortcuts } from '@/features/global/components/keyboard-shortcuts/resolve-shortcuts'

const pos = {
  isCheckoutOpen: false,
  hasCartItems: false,
  hasActiveSearch: false,
  hasSearchResults: false,
}

describe('resolveShortcuts routing', () => {
  it('products path returns productListShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/products', pos)
    expect(result).toBe(productListShortcuts)
  })

  it('orders path (no subsegment) returns orderListShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/orders', pos)
    expect(result).toBe(orderListShortcuts)
  })

  it('orders path with order id returns orderDetailShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/orders/abc123', pos)
    expect(result).toBe(orderDetailShortcuts)
  })

  it('operations path (no subsegment) returns storeOperationsShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/operations', pos)
    expect(result).toBe(storeOperationsShortcuts)
  })

  it('operations/branches path returns operationsSubListShortcuts', () => {
    const result = resolveShortcuts('/stores/mystore/operations/branches', pos)
    expect(result).toBe(operationsSubListShortcuts)
  })
})
