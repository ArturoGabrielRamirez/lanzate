/**
 * Storefront Checkout Totals Tests
 *
 * The checkout summary computes its numbers with the same calculator the server
 * uses (computeOrderTotals): cart prices already synced with the server, store
 * tax on products, the selected branch's (or store's) shipping, minimum and
 * maximum order.
 */

import { describe, expect, it } from 'bun:test'

import type { CartItem } from '@/features/storefront/types/cart.types'
import { buildStorefrontCheckoutTotals } from '@/features/storefront/utils/checkout-totals'

function item(overrides: Partial<CartItem> = {}): CartItem {
  return { variantId: 'v1', productId: 'p1', quantity: 1, unitPrice: 1000, listPrice: 1000, productName: 'Remera', sku: 'SKU', imageUrl: null, ...overrides }
}

const base = { taxRate: 0, fulfillmentType: 'PICKUP' as const, shippingFlatRate: null, shippingFreeAbove: null, minimumOrderAmount: null }

describe('buildStorefrontCheckoutTotals', () => {
  it('adds the store tax on products', () => {
    const totals = buildStorefrontCheckoutTotals({ ...base, items: [item()], taxRate: 21 })
    expect(totals).toMatchObject({ subtotal: 1000, taxTotal: 210, total: 1210 })
  })

  it('separates the campaign discount from the list subtotal', () => {
    const totals = buildStorefrontCheckoutTotals({ ...base, items: [item({ unitPrice: 800, listPrice: 1000, quantity: 2 })] })
    expect(totals).toMatchObject({ subtotal: 2000, discountTotal: 400, total: 1600 })
  })

  it('uses the list price as unit price when the item has no listPrice', () => {
    const totals = buildStorefrontCheckoutTotals({ ...base, items: [item({ listPrice: undefined, unitPrice: 900 })] })
    expect(totals).toMatchObject({ subtotal: 900, discountTotal: 0, total: 900 })
  })

  it('charges the effective shipping rate on delivery, free above the threshold', () => {
    const delivery = { ...base, fulfillmentType: 'DELIVERY' as const, shippingFlatRate: 500, shippingFreeAbove: 5000 }
    expect(buildStorefrontCheckoutTotals({ ...delivery, items: [item()] }).shippingTotal).toBe(500)
    expect(buildStorefrontCheckoutTotals({ ...delivery, items: [item({ quantity: 5 })] }).shippingTotal).toBe(0)
  })

  it('flags the minimum on the products amount', () => {
    expect(buildStorefrontCheckoutTotals({ ...base, items: [item()], minimumOrderAmount: 5000 }).belowMinimum).toBe(true)
  })

  it('flags the maximum on the products amount after discounts', () => {
    // 3 × 1000 list, 3 × 800 paid = 2400
    const items = [item({ unitPrice: 800, listPrice: 1000, quantity: 3 })]
    expect(buildStorefrontCheckoutTotals({ ...base, items, maximumOrderAmount: 2399.99 }).aboveMaximum).toBe(true)
    expect(buildStorefrontCheckoutTotals({ ...base, items, maximumOrderAmount: 2400 }).aboveMaximum).toBe(false)
  })

  it('does not count shipping nor tax for the maximum', () => {
    const delivery = { ...base, fulfillmentType: 'DELIVERY' as const, shippingFlatRate: 500, shippingFreeAbove: null, taxRate: 21 }
    const totals = buildStorefrontCheckoutTotals({ ...delivery, items: [item()], maximumOrderAmount: 1000 })
    expect(totals.total).toBe(1710)
    expect(totals.aboveMaximum).toBe(false)
  })

  it('has no maximum when none is passed', () => {
    expect(buildStorefrontCheckoutTotals({ ...base, items: [item({ quantity: 99 })] }).aboveMaximum).toBe(false)
  })
})
