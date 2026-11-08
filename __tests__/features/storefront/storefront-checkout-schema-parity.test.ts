/**
 * Signed-in and guest checkout validate the same (sales-full-audit-2026-10-28.md,
 * bajo "el esquema de compra con sesión es más flojo que el de invitado";
 * plan: agent-os/audits/sales-bajo-signed-in-checkout-schema.md)
 *
 * The signed-in action took DIGITAL as a fulfillment (also for physical
 * products, skipping the branch's pickup/delivery check) and any non-null
 * object as the delivery address. Both actions now share one schema: pickup
 * or delivery, the address validated, name and email required.
 */

import { describe, expect, it } from 'bun:test'

import { checkoutGuestOrderSchema } from '@/features/storefront/orders/schemas/checkout-guest-order.schema'
import { createStorefrontOrderSchema } from '@/features/storefront/orders/schemas/create-storefront-order.schema'

const ADDRESS = {
  street: 'Av. Corrientes',
  number: '1234',
  city: 'Buenos Aires',
  province: 'Buenos Aires',
  postalCode: 'C1043',
}

function order(overrides: Record<string, unknown> = {}) {
  return {
    storeId: 'store-1',
    branchId: 'branch-1',
    customerName: 'Ana',
    customerEmail: 'ana@example.com',
    items: [{ variantId: 'v1', productId: 'p1', quantity: 1 }],
    fulfillment: { type: 'PICKUP' },
    paymentMethodId: 'pm-1',
    ...overrides,
  }
}

async function errorOf(schema: typeof createStorefrontOrderSchema, input: unknown): Promise<string | null> {
  try {
    await schema.validate(input)
    return null
  } catch (error) {
    return (error as Error).message
  }
}

describe('storefront checkout schemas', () => {
  it('are the same schema for both doors', () => {
    expect(checkoutGuestOrderSchema).toBe(createStorefrontOrderSchema)
  })
})

describe.each([
  ['signed-in buyer', createStorefrontOrderSchema],
  ['guest', checkoutGuestOrderSchema],
] as const)('%s', (_name, schema) => {
  it('rejects DIGITAL as a fulfillment', async () => {
    expect(await errorOf(schema, order({ fulfillment: { type: 'DIGITAL' } }))).toBe('errors.order.fulfillmentTypeInvalid')
  })

  it('rejects a delivery with an empty address', async () => {
    expect(await errorOf(schema, order({ fulfillment: { type: 'DELIVERY', address: {} } }))).not.toBeNull()
  })

  it('takes a delivery with a full address and drops unknown address fields', async () => {
    const out = await schema.validate(order({ fulfillment: { type: 'DELIVERY', address: { ...ADDRESS, extra: 'x' } } }), {
      stripUnknown: true,
    })

    expect(out.fulfillment?.address).toEqual(ADDRESS)
  })

  it('takes a pickup without an address', async () => {
    expect(await errorOf(schema, order())).toBeNull()
  })

  // An all-digital cart skips the pickup/delivery step; the server decides
  // (and rejects a missing one when there are physical lines) — fase 2 of
  // sales-digital-delivery-plan.md
  it('takes an order without a fulfillment', async () => {
    const out = await schema.validate(order({ fulfillment: undefined }), { stripUnknown: true })
    expect(out.fulfillment).toBeUndefined()
  })

  it('requires name and email', async () => {
    expect(await errorOf(schema, order({ customerName: undefined }))).not.toBeNull()
    expect(await errorOf(schema, order({ customerEmail: undefined }))).not.toBeNull()
  })
})
