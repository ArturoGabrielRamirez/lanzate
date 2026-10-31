/**
 * Storefront Order Schemas Tests
 *
 * Both checkout actions (authenticated and guest) validate with stripUnknown and
 * pass only the validated value to the service. These tests verify the buyer's
 * expectations (what the summary showed) survive and unknown fields are dropped.
 */

import { describe, expect, it } from 'bun:test'

import { checkoutGuestOrderSchema } from '@/features/storefront/orders/schemas/checkout-guest-order.schema'
import { createStorefrontOrderSchema } from '@/features/storefront/orders/schemas/create-storefront-order.schema'

const base = {
  storeId: 'store-1',
  branchId: 'branch-1',
  customerName: 'Comprador',
  customerEmail: 'comprador@example.com',
  fulfillment: { type: 'PICKUP' },
  // Payment method the buyer chose — required since point 14 (its surcharge goes into the total)
  paymentMethodId: 'bpm-1',
  expectedTotal: 1200,
  expectedSurchargeTotal: 120,
  surcharge: 999,
  items: [{ variantId: 'v1', productId: 'p1', quantity: 1, expectedUnitPrice: 1200, expectedSaleEventId: 'e-1', unitPrice: 0 }],
}

describe.each([
  ['createStorefrontOrderSchema', createStorefrontOrderSchema],
  ['checkoutGuestOrderSchema', checkoutGuestOrderSchema],
] as const)('%s with stripUnknown', (_name, schema) => {
  it('keeps the expectations and drops unknown fields', async () => {
    const out = (await schema.validate(base, { abortEarly: false, stripUnknown: true })) as Record<string, unknown> & {
      items: Array<Record<string, unknown>>
    }

    expect(out.expectedTotal).toBe(1200)
    expect(out.expectedSurchargeTotal).toBe(120)
    expect(out.paymentMethodId).toBe('bpm-1')
    expect(out.items[0].expectedUnitPrice).toBe(1200)
    expect(out.items[0].expectedSaleEventId).toBe('e-1')
    expect(out).not.toHaveProperty('surcharge')
    expect(out.items[0]).not.toHaveProperty('unitPrice')
  })
})
