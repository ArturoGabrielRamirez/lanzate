/**
 * Compute Order Totals Tests
 *
 * computeOrderTotals is the single totals calculator shared by the POS (screen +
 * server) and the storefront. These tests pin its rules:
 * - everything in integer cents, so screen and server never differ by $0.01;
 * - subtotal = list prices, discount = list − final, net = what products cost;
 * - tax on the net products amount only (never on shipping), rounded to cents;
 * - shipping: DELIVERY only, branch rate then store rate, free when net ≥ threshold;
 * - minimum and (online) maximum order measured against the net products amount;
 * - no rounding of totals.
 *
 * computeShippingTotal is the shared shipping rule (also used by the storefront order).
 */

import { describe, expect, it } from 'bun:test'

import type { ComputeOrderTotalsInput } from '@/features/sales/types/order-totals.types'
import { computeOrderTotals, computeShippingTotal } from '@/features/sales/utils/compute-order-totals'

const NO_SHIPPING: ComputeOrderTotalsInput['shipping'] = {
  fulfillmentType: 'PICKUP',
  branchFlatRate: null,
  branchFreeAbove: null,
  storeFlatRate: null,
  storeFreeAbove: null,
}

function totals(overrides: Partial<ComputeOrderTotalsInput> = {}) {
  return computeOrderTotals({
    lines: [],
    taxRate: 0,
    shipping: NO_SHIPPING,
    minimumOrderAmount: null,
    ...overrides,
  })
}

describe('computeOrderTotals — products', () => {
  it('returns zeros for an empty cart', () => {
    expect(totals()).toEqual({
      lines: [],
      subtotal: 0,
      discountTotal: 0,
      netSubtotal: 0,
      taxTotal: 0,
      shippingTotal: 0,
      total: 0,
      belowMinimum: false,
      aboveMaximum: false,
    })
  })

  it('sums a line without discount', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 1000, effectivePrice: 1000, quantity: 2 }] })
    expect(result.lines).toEqual([
      { key: 'a', listPrice: 1000, effectivePrice: 1000, quantity: 2, lineGross: 2000, lineDiscount: 0, lineNet: 2000 },
    ])
    expect(result.subtotal).toBe(2000)
    expect(result.discountTotal).toBe(0)
    expect(result.total).toBe(2000)
  })

  it('separates the campaign discount from the list subtotal', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 1500, effectivePrice: 1350, quantity: 1 }] })
    expect(result.subtotal).toBe(1500)
    expect(result.discountTotal).toBe(150)
    expect(result.netSubtotal).toBe(1350)
    expect(result.total).toBe(1350)
  })

  it('adds cents exactly (3 × $33.33 = $99.99)', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 33.33, effectivePrice: 33.33, quantity: 3 }] })
    expect(result.total).toBe(99.99)
  })

  it('rounds a unit price with more than 2 decimals to cents', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 10.005, effectivePrice: 10.005, quantity: 1 }] })
    expect(result.lines[0].effectivePrice).toBe(10.01)
  })

  it('ignores lines with quantity 0', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 1000, effectivePrice: 1000, quantity: 0 }] })
    expect(result.total).toBe(0)
  })

  it('throws on a negative quantity', () => {
    expect(() => totals({ lines: [{ key: 'a', listPrice: 10, effectivePrice: 10, quantity: -1 }] })).toThrow()
  })

  it('throws on a negative price', () => {
    expect(() => totals({ lines: [{ key: 'a', listPrice: 10, effectivePrice: -1, quantity: 1 }] })).toThrow()
  })
})

describe('computeOrderTotals — tax', () => {
  it('rounds tax to cents (21% of $99.99 = $21.00)', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 33.33, effectivePrice: 33.33, quantity: 3 }], taxRate: 21 })
    expect(result.taxTotal).toBe(21)
    expect(result.total).toBe(120.99)
  })

  it('applies tax on the net (discounted) amount', () => {
    const result = totals({ lines: [{ key: 'a', listPrice: 1000, effectivePrice: 800, quantity: 1 }], taxRate: 10 })
    expect(result.taxTotal).toBe(80)
    expect(result.total).toBe(880)
  })

  it('does not apply tax on shipping', () => {
    const result = totals({
      lines: [{ key: 'a', listPrice: 1000, effectivePrice: 1000, quantity: 1 }],
      taxRate: 10,
      shipping: { ...NO_SHIPPING, fulfillmentType: 'DELIVERY', storeFlatRate: 500 },
    })
    expect(result.taxTotal).toBe(100)
    expect(result.shippingTotal).toBe(500)
    expect(result.total).toBe(1600)
  })
})

describe('computeOrderTotals — minimum order', () => {
  const line = { key: 'a', listPrice: 5000, effectivePrice: 4500, quantity: 1 }

  it('is below the minimum when the net products amount is lower, even if the total is higher', () => {
    const result = totals({
      lines: [line],
      taxRate: 21,
      shipping: { ...NO_SHIPPING, fulfillmentType: 'DELIVERY', storeFlatRate: 800 },
      minimumOrderAmount: 5000,
    })
    expect(result.total).toBe(6245)
    expect(result.belowMinimum).toBe(true)
  })

  it('meets the minimum exactly', () => {
    expect(totals({ lines: [line], minimumOrderAmount: 4500 }).belowMinimum).toBe(false)
  })

  it('never flags when there is no minimum', () => {
    expect(totals({ lines: [line], minimumOrderAmount: null }).belowMinimum).toBe(false)
  })
})

describe('computeOrderTotals — maximum order (online)', () => {
  const line = { key: 'a', listPrice: 5000, effectivePrice: 4500, quantity: 1 }

  it('is not above the maximum when the products amount is exactly the maximum', () => {
    expect(totals({ lines: [line], maximumOrderAmount: 4500 }).aboveMaximum).toBe(false)
  })

  it('is above the maximum one cent over it', () => {
    expect(totals({ lines: [line], maximumOrderAmount: 4499.99 }).aboveMaximum).toBe(true)
  })

  it('measures after discounts: the list price over the maximum does not count', () => {
    // list 5000 > 4800, but the buyer pays 4500 for the products
    expect(totals({ lines: [line], maximumOrderAmount: 4800 }).aboveMaximum).toBe(false)
  })

  it('does not count tax nor shipping, same base as the minimum', () => {
    const result = totals({
      lines: [line],
      taxRate: 21,
      shipping: { ...NO_SHIPPING, fulfillmentType: 'DELIVERY', storeFlatRate: 800 },
      maximumOrderAmount: 5000,
    })
    expect(result.total).toBe(6245)
    expect(result.aboveMaximum).toBe(false)
  })

  it('never flags when there is no maximum (absent or null)', () => {
    expect(totals({ lines: [line] }).aboveMaximum).toBe(false)
    expect(totals({ lines: [line], maximumOrderAmount: null }).aboveMaximum).toBe(false)
  })
})

describe('computeShippingTotal', () => {
  const base = {
    fulfillmentType: 'DELIVERY',
    netSubtotal: 1000,
    branchFlatRate: null,
    branchFreeAbove: null,
    storeFlatRate: null,
    storeFreeAbove: null,
  }

  it('is 0 for pickup regardless of rates', () => {
    expect(computeShippingTotal({ ...base, fulfillmentType: 'PICKUP', branchFlatRate: 500, storeFlatRate: 200 })).toBe(0)
  })

  it('uses the branch rate first', () => {
    expect(computeShippingTotal({ ...base, branchFlatRate: 500, storeFlatRate: 200 })).toBe(500)
  })

  it('falls back to the store rate', () => {
    expect(computeShippingTotal({ ...base, storeFlatRate: 200 })).toBe(200)
  })

  it('is 0 when no rate is configured', () => {
    expect(computeShippingTotal(base)).toBe(0)
  })

  it('uses the branch threshold before the store threshold', () => {
    expect(computeShippingTotal({ ...base, storeFlatRate: 200, branchFreeAbove: 2000, storeFreeAbove: 500 })).toBe(200)
  })

  it('is free exactly at the threshold', () => {
    expect(computeShippingTotal({ ...base, storeFlatRate: 200, storeFreeAbove: 1000 })).toBe(0)
  })

  it('measures the free-shipping threshold after discounts', () => {
    const result = totals({
      lines: [{ key: 'a', listPrice: 11000, effectivePrice: 9000, quantity: 1 }],
      shipping: { ...NO_SHIPPING, fulfillmentType: 'DELIVERY', storeFlatRate: 800, storeFreeAbove: 10000 },
    })
    expect(result.shippingTotal).toBe(800)
  })
})

// Digital lines aren't shipped (sales-digital-delivery-plan.md, fase 2)
describe('computeOrderTotals — digital lines', () => {
  const DELIVERY = { ...NO_SHIPPING, fulfillmentType: 'DELIVERY', storeFlatRate: 800, storeFreeAbove: 10000 }

  it('charges no shipping when every line is digital', () => {
    const result = totals({
      lines: [{ key: 'ebook', listPrice: 5000, effectivePrice: 5000, quantity: 1, isDigital: true }],
      shipping: DELIVERY,
    })
    expect(result.shippingTotal).toBe(0)
    expect(result.total).toBe(5000)
  })

  it('measures the free-shipping threshold on the physical lines only', () => {
    const result = totals({
      lines: [
        { key: 'mug', listPrice: 6000, effectivePrice: 6000, quantity: 1 },
        { key: 'ebook', listPrice: 5000, effectivePrice: 5000, quantity: 1, isDigital: true },
      ],
      shipping: DELIVERY,
    })
    // 11000 in products, but only 6000 is shipped: below the 10000 threshold
    expect(result.shippingTotal).toBe(800)
    expect(result.netSubtotal).toBe(11000)
    expect(result.total).toBe(11800)
  })

  it('is free when the physical lines alone reach the threshold', () => {
    const result = totals({
      lines: [
        { key: 'mug', listPrice: 10000, effectivePrice: 10000, quantity: 1 },
        { key: 'ebook', listPrice: 5000, effectivePrice: 5000, quantity: 1, isDigital: true },
      ],
      shipping: DELIVERY,
    })
    expect(result.shippingTotal).toBe(0)
  })

  it('still counts digital lines toward the minimum order', () => {
    const result = totals({
      lines: [{ key: 'ebook', listPrice: 5000, effectivePrice: 5000, quantity: 1, isDigital: true }],
      minimumOrderAmount: 5000,
    })
    expect(result.belowMinimum).toBe(false)
  })
})
