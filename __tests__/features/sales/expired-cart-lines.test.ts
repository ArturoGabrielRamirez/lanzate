/**
 * Expired Cart Lines Tests (point 11)
 *
 * Which POS cart items would sell units from expired lots — what the cart
 * flags ("incluye N vencidas") and the checkout asks the cashier to confirm.
 */

import { describe, expect, it } from 'bun:test'

import type { CartItem } from '@/features/sales/types'
import { getExpiredCartLines } from '@/features/sales/utils/expired-cart-lines'

const item = (overrides: Partial<CartItem>): CartItem => ({
  id: 'v1',
  productId: 'p1',
  variantId: 'v1',
  name: 'Yogur',
  price: 100,
  cost: 0,
  quantity: 1,
  trackInventory: true,
  availableStock: 1,
  expiredStock: 2,
  ...overrides,
})

describe('getExpiredCartLines', () => {
  it('counts the units past the good ones', () => {
    expect(getExpiredCartLines([item({ quantity: 3 })])).toEqual([{ variantId: 'v1', name: 'Yogur', count: 2 }])
  })

  it('nothing while the quantity fits in good lots', () => {
    expect(getExpiredCartLines([item({ quantity: 1 })])).toEqual([])
  })

  it('skips unlimited items and items whose availability is still unknown', () => {
    expect(getExpiredCartLines([item({ quantity: 5, trackInventory: false })])).toEqual([])
    expect(getExpiredCartLines([item({ quantity: 5, availableStock: undefined })])).toEqual([])
  })
})
