/**
 * POS Order Schema Tests
 *
 * The POS action validates with stripUnknown and passes only the validated
 * value to the service. These tests verify that money fields the screen used
 * to send (eventPrice, taxRate, shippingTotal) are dropped, while the fields
 * the server needs (notes, expectations, offline marker) survive.
 */

import { describe, expect, it } from 'bun:test'

import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'

describe('posOrderSchema with stripUnknown', () => {
  it('drops client money fields and keeps the rest', async () => {
    const out = await posOrderSchema.validate(
      {
        storeId: 'store-1',
        branchId: 'branch-1',
        notes: 'Sin cebolla',
        taxRate: 21,
        shippingTotal: -5000,
        expectedTotal: 800,
        offlineQueuedAt: '2026-10-24T23:58:00Z',
        fulfillmentType: 'PICKUP',
        payments: [{ method: 'CASH', amount: 800 }],
        items: [
          {
            variantId: 'v1',
            productId: 'p1',
            quantity: 1,
            price: 1000,
            eventPrice: 0,
            expectedUnitPrice: 800,
            expectedSaleEventId: 'e-20',
          },
        ],
      },
      { abortEarly: false, stripUnknown: true },
    )

    expect(out).not.toHaveProperty('taxRate')
    expect(out).not.toHaveProperty('shippingTotal')
    expect(out.items[0]).not.toHaveProperty('eventPrice')
    expect(out.notes).toBe('Sin cebolla')
    expect(out.expectedTotal).toBe(800)
    expect(out.offlineQueuedAt).toBe('2026-10-24T23:58:00Z')
    expect(out.items[0].expectedUnitPrice).toBe(800)
    expect(out.items[0].expectedSaleEventId).toBe('e-20')
    expect(out.deliveryAddress).toBeUndefined()
  })

  it('rejects a negative expected total', async () => {
    await expect(
      posOrderSchema.validate({
        storeId: 'store-1',
        branchId: 'branch-1',
        expectedTotal: -1,
        items: [{ variantId: 'v1', productId: 'p1', quantity: 1, price: 10 }],
      }),
    ).rejects.toThrow()
  })
})
