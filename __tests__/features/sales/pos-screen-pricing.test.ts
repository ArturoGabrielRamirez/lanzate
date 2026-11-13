/**
 * POS Screen Pricing Logic Tests (point 5)
 *
 * Pure logic behind the POS screen:
 * - applyPreviewToCart: the cart shows exactly what the server will charge.
 * - estimatePosCartTotals: local estimate (same calculator) while the preview loads
 *   or when the server cannot be reached.
 * - resolvePosOrderErrorAction / resyncSinglePaymentRow: what the screen does when
 *   the server rejects a sale.
 * - mapCheckoutFormToOrderInput: sends what the cashier saw (expectations), never
 *   client-side money fields.
 */

import { describe, expect, it } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { CartItem } from '@/features/sales/types'
import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import type { PosCartPreview } from '@/features/sales/types/pos-cart-pricing.types'
import { mapCheckoutFormToOrderInput } from '@/features/sales/utils/map-checkout-form-to-order-input'
import { applyPreviewToCart, estimatePosCartTotals } from '@/features/sales/utils/pos-cart-pricing.utils'
import { resolvePosOrderErrorAction, resyncSinglePaymentRow } from '@/features/sales/utils/resolve-pos-order-error'

function cartItem(overrides: Partial<CartItem> = {}): CartItem {
  return { id: 'v1', productId: 'p1', variantId: 'v1', name: 'Remera', price: 1000, cost: 0, quantity: 2, ...overrides }
}

function preview(overrides: Partial<PosCartPreview> = {}): PosCartPreview {
  return {
    lines: [{ variantId: 'v1', productId: 'p1', listPrice: 1000, effectivePrice: 800, saleEventIds: ['e-20'], eventName: 'Finde 20%' }],
    totals: { lines: [], subtotal: 2000, discountTotal: 400, netSubtotal: 1600, taxTotal: 0, shippingTotal: 0, total: 1600, belowMinimum: false, aboveMaximum: false },
    minimumOrderAmount: null,
    ...overrides,
  }
}

describe('applyPreviewToCart', () => {
  it('sets list price, campaign price, name and id from the server', () => {
    const [item] = applyPreviewToCart([cartItem({ price: 900 })], preview())
    expect(item).toMatchObject({ price: 1000, eventPrice: 800, activeEventName: 'Finde 20%', saleEventIds: ['e-20'] })
  })

  it('clears a campaign the server no longer applies', () => {
    const noCampaign = preview({ lines: [{ variantId: 'v1', productId: 'p1', listPrice: 1000, effectivePrice: 1000, saleEventIds: [], eventName: null }] })
    const [item] = applyPreviewToCart([cartItem({ eventPrice: 800, activeEventName: 'Finde 20%', saleEventIds: ['e-20'] })], noCampaign)
    expect(item.eventPrice).toBeUndefined()
    expect(item.activeEventName).toBeUndefined()
    expect(item.saleEventIds).toBeUndefined()
  })

  it('leaves lines the preview does not include untouched', () => {
    const other = cartItem({ id: 'v2', variantId: 'v2', price: 50 })
    const [, untouched] = applyPreviewToCart([cartItem(), other], preview())
    expect(untouched).toBe(other)
  })
})

describe('estimatePosCartTotals', () => {
  it('uses the last known campaign price, the store tax and the last shipping', () => {
    const totals = estimatePosCartTotals({
      cartItems: [cartItem({ eventPrice: 800 })],
      taxRate: 10,
      lastShippingTotal: 500,
      minimumOrderAmount: null,
    })
    expect(totals).toMatchObject({ subtotal: 2000, discountTotal: 400, taxTotal: 160, shippingTotal: 500, total: 2260 })
  })

  it('flags the minimum on the products amount', () => {
    const totals = estimatePosCartTotals({ cartItems: [cartItem({ quantity: 1 })], taxRate: 0, lastShippingTotal: 0, minimumOrderAmount: 5000 })
    expect(totals.belowMinimum).toBe(true)
  })
})

describe('resolvePosOrderErrorAction', () => {
  it('refreshes prices for PROMO_ENDED and PRICES_CHANGED', () => {
    expect(resolvePosOrderErrorAction(ORDER_ERROR_MESSAGES.PROMO_ENDED)).toEqual({ refreshPricing: true, reloadPaymentMethods: false, reloadCashShift: false, openCashShift: false })
    expect(resolvePosOrderErrorAction(ORDER_ERROR_MESSAGES.PRICES_CHANGED)).toEqual({ refreshPricing: true, reloadPaymentMethods: false, reloadCashShift: false, openCashShift: false })
  })

  it('reloads payment methods when a method is not enabled', () => {
    expect(resolvePosOrderErrorAction(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED)).toEqual({ refreshPricing: false, reloadPaymentMethods: true, reloadCashShift: false, openCashShift: false })
    expect(resolvePosOrderErrorAction(ORDER_ERROR_MESSAGES.MULTIPLE_PAYMENTS_NOT_ENABLED)).toEqual({ refreshPricing: false, reloadPaymentMethods: true, reloadCashShift: false, openCashShift: false })
  })

  it('reloads payment methods when the surcharge changed (M22)', () => {
    expect(resolvePosOrderErrorAction(ORDER_ERROR_MESSAGES.SURCHARGE_CHANGED)).toEqual({ refreshPricing: false, reloadPaymentMethods: true, reloadCashShift: false, openCashShift: false })
  })

  it('does nothing special for other errors', () => {
    expect(resolvePosOrderErrorAction('errors.order.notFound')).toEqual({ refreshPricing: false, reloadPaymentMethods: false, reloadCashShift: false, openCashShift: false })
  })
})

describe('resyncSinglePaymentRow', () => {
  it('updates a single row that held the old total', () => {
    const rows = [{ id: 'r1', method: 'CASH' as const, amount: '800.00' }]
    expect(resyncSinglePaymentRow(rows, 800, 1000)).toEqual([{ id: 'r1', method: 'CASH', amount: '1000.00' }])
  })

  it('keeps a single row the cashier edited', () => {
    const rows = [{ id: 'r1', method: 'CASH' as const, amount: '2000.00' }]
    expect(resyncSinglePaymentRow(rows, 800, 1000)).toBe(rows)
  })

  it('keeps several rows', () => {
    const rows = [
      { id: 'r1', method: 'CASH' as const, amount: '400.00' },
      { id: 'r2', method: 'CARD' as const, amount: '400.00' },
    ]
    expect(resyncSinglePaymentRow(rows, 800, 1000)).toBe(rows)
  })
})

describe('mapCheckoutFormToOrderInput', () => {
  const formState: PosCheckoutFormState = {
    checkoutMode: 'PAID',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    notes: '',
    payments: [{ id: 'r1', method: 'CASH', amount: '1600' }],
    fulfillmentType: 'PICKUP',
    scheduledFor: '',
    pickupBranchId: '',
    deliveryAddress: { street: '', city: '', state: '', zipCode: '', country: '', notes: '' },
  }

  it('sends the expectations the cashier saw and no client money fields', () => {
    const input = mapCheckoutFormToOrderInput({
      formState,
      cartItems: [cartItem({ eventPrice: 800, saleEventIds: ['e-20'] })],
      storeId: 's1',
      branchId: 'b1',
      clientReferenceId: '00000000-0000-4000-8000-000000000000',
      posDeviceId: 'device',
      expectedTotal: 1600,
    })

    expect(input.items[0]).toMatchObject({ expectedUnitPrice: 800, expectedSaleEventIds: ['e-20'] })
    expect(input.expectedTotal).toBe(1600)
    expect(input.items[0]).not.toHaveProperty('eventPrice')
    expect(input).not.toHaveProperty('taxRate')
    expect(input).not.toHaveProperty('shippingTotal')
  })

  it('sends the list price as expectation when there is no campaign', () => {
    const input = mapCheckoutFormToOrderInput({
      formState,
      cartItems: [cartItem()],
      storeId: 's1',
      branchId: 'b1',
      clientReferenceId: '00000000-0000-4000-8000-000000000000',
      posDeviceId: 'device',
      expectedTotal: 2000,
    })
    expect(input.items[0]).toMatchObject({ expectedUnitPrice: 1000, expectedSaleEventIds: [] })
  })
})
