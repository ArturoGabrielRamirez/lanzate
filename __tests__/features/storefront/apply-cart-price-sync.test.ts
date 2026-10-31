/**
 * Cart Price Sync Tests (M27)
 *
 * A price check that finds no difference must leave the cart array untouched,
 * so the checkout doesn't re-run effects keyed on `items` (which used to reset
 * the buyer's branch and fulfillment type).
 */

import { describe, expect, it } from 'bun:test'

import type { CartItem, CartPriceSync } from '@/features/storefront/types/cart.types'
import { applyCartPriceSync } from '@/features/storefront/utils/apply-cart-price-sync'

function item(overrides: Partial<CartItem> = {}): CartItem {
  return { variantId: 'v1', productId: 'p1', quantity: 1, unitPrice: 800, listPrice: 1000, productName: 'Remera', sku: 'SKU', imageUrl: null, eventName: 'Promo', saleEventIds: ['e1'], ...overrides }
}

function sync(overrides: Partial<CartPriceSync> = {}): CartPriceSync {
  return { variantId: 'v1', unitPrice: 800, listPrice: 1000, eventName: 'Promo', saleEventIds: ['e1'], ...overrides }
}

describe('applyCartPriceSync', () => {
  it('returns the same array when no price changed', () => {
    const items = [item(), item({ variantId: 'v2' })]
    expect(applyCartPriceSync(items, [sync(), sync({ variantId: 'v2' })])).toBe(items)
  })

  it('treats a missing eventName / saleEventIds as no promo', () => {
    const items = [item({ eventName: undefined, saleEventIds: undefined, unitPrice: 1000 })]
    expect(applyCartPriceSync(items, [sync({ unitPrice: 1000, eventName: null, saleEventIds: [] })])).toBe(items)
  })

  it('updates only the items whose price changed', () => {
    const untouched = item({ variantId: 'v2' })
    const items = [item(), untouched]
    const next = applyCartPriceSync(items, [sync({ unitPrice: 1000, eventName: null, saleEventIds: [] }), sync({ variantId: 'v2' })])
    expect(next).not.toBe(items)
    expect(next[0]).toMatchObject({ unitPrice: 1000, eventName: null, saleEventIds: [] })
    expect(next[1]).toBe(untouched)
  })

  it('detects a change in the applied promos alone', () => {
    const items = [item()]
    expect(applyCartPriceSync(items, [sync({ saleEventIds: ['e2'] })])).not.toBe(items)
  })
})
