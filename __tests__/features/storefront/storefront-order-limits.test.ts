/**
 * Storefront order ceilings (sales-full-audit-2026-10-28.md, bajo "sin tope de
 * cantidad ni de líneas en el servidor"; plan: agent-os/audits/sales-bajo-order-limits.md)
 *
 * The cart already stopped each line at 99, but only in the browser: both
 * storefront actions (the guest one is public) took any quantity and any
 * number of lines. The server now checks the same 99 per line, and 50 lines.
 */

import { describe, expect, it } from 'bun:test'

import { checkoutGuestOrderSchema } from '@/features/storefront/orders/schemas/checkout-guest-order.schema'
import { createStorefrontOrderSchema } from '@/features/storefront/orders/schemas/create-storefront-order.schema'

const line = (quantity: number, index = 0) => ({ variantId: `v${index}`, productId: `p${index}`, quantity })
const lines = (count: number) => Array.from({ length: count }, (_, index) => line(1, index))

const signedIn = (items: unknown[]) => ({
  storeId: 'store-1',
  branchId: 'branch-1',
  // Required for both doors since sales-bajo-signed-in-checkout-schema.md
  customerName: 'Ana',
  customerEmail: 'ana@example.com',
  items,
  fulfillment: { type: 'PICKUP' },
  paymentMethodId: 'pm-1',
})
const guest = (items: unknown[]) => ({
  storeId: 'store-1',
  branchId: 'branch-1',
  customerName: 'Ana',
  customerEmail: 'ana@example.com',
  items,
  fulfillment: { type: 'PICKUP' },
  paymentMethodId: 'pm-1',
})

async function errorOf(schema: { validate: (input: unknown) => Promise<unknown> }, input: unknown): Promise<string | null> {
  try {
    await schema.validate(input)
    return null
  } catch (error) {
    return (error as Error).message
  }
}

describe.each([
  ['signed-in buyer', createStorefrontOrderSchema, signedIn],
  ['guest', checkoutGuestOrderSchema, guest],
] as const)('%s', (_name, schema, build) => {
  it('takes up to 99 units per line, like the cart', async () => {
    expect(await errorOf(schema, build([line(99)]))).toBeNull()
    expect(await errorOf(schema, build([line(100)]))).toBe('errors.order.cartQuantityMax')
  })

  it('takes up to 50 lines', async () => {
    expect(await errorOf(schema, build(lines(50)))).toBeNull()
    expect(await errorOf(schema, build(lines(51)))).toBe('errors.order.cartItemsMax')
  })
})
