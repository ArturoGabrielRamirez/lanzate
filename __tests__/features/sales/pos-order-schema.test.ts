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

const CLIENT_REFERENCE_ID = '7d1f6f0e-2c4a-4b8e-9a51-3f2d6c8b9e10'
const base = {
  storeId: 'store-1',
  branchId: 'branch-1',
  items: [{ variantId: 'v1', productId: 'p1', quantity: 1, price: 10 }],
}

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
        clientReferenceId: CLIENT_REFERENCE_ID,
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

  // M7: the offline marker is the queue's — a valid date, sent with its clientReferenceId
  it('rejects an offline marker that is not a date', async () => {
    await expect(
      posOrderSchema.validate({ ...base, clientReferenceId: CLIENT_REFERENCE_ID, offlineQueuedAt: 'ayer a la tarde' }),
    ).rejects.toThrow('errors.order.offlineQueuedAtInvalid')
    await expect(
      posOrderSchema.validate({ ...base, clientReferenceId: CLIENT_REFERENCE_ID, offlineQueuedAt: '2026-10-24' }),
    ).rejects.toThrow('errors.order.offlineQueuedAtInvalid')
  })

  it('rejects an offline marker without clientReferenceId', async () => {
    await expect(posOrderSchema.validate({ ...base, offlineQueuedAt: '2026-10-24T23:58:00.000Z' })).rejects.toThrow(
      'errors.order.offlineClientReferenceRequired',
    )
  })

  it('accepts the marker the queue sends', async () => {
    const out = await posOrderSchema.validate({ ...base, clientReferenceId: CLIENT_REFERENCE_ID, offlineQueuedAt: new Date().toISOString() })
    expect(out.offlineQueuedAt).toBeDefined()
  })
})

// Bajo "clientReferenceId por HTTP" (agent-os/audits/sales-bajo-client-reference-uuid.md)
describe('posOrderSchema — clientReferenceId', () => {
  async function errorOf(clientReferenceId: string): Promise<string | null> {
    try {
      await posOrderSchema.validate({ ...base, clientReferenceId })
      return null
    } catch (error) {
      return (error as Error).message
    }
  }

  it('accepts a UUID', async () => {
    expect(await errorOf(CLIENT_REFERENCE_ID)).toBeNull()
  })

  it('accepts the old HTTP fallback, so sales stuck in the offline queue can upload', async () => {
    expect(await errorOf('1730812345678-a3f9c2e17b4d8')).toBeNull()
  })

  it('rejects anything else, with a translated key', async () => {
    for (const value of ['123-abc', 'not-a-uuid', '1730812345678-XYZ', '1730812345678-']) {
      expect(await errorOf(value)).toBe('errors.order.clientReferenceIdInvalid')
    }
  })
})

// Bajo "límites de cantidad y de líneas" (agent-os/audits/sales-bajo-order-limits.md)
describe('posOrderSchema — ceilings', () => {
  async function errorOf(input: Record<string, unknown>): Promise<string | null> {
    try {
      await posOrderSchema.validate(input)
      return null
    } catch (error) {
      return (error as Error).message
    }
  }
  const line = (quantity: number) => ({ variantId: 'v1', productId: 'p1', quantity, price: 10 })

  it('takes up to 9,999 units per line, not one more', async () => {
    expect(await errorOf({ ...base, items: [line(9999)] })).toBeNull()
    expect(await errorOf({ ...base, items: [line(10000)] })).toBe('errors.order.quantityMax')
  })

  it('takes up to 300 lines, not one more', async () => {
    expect(await errorOf({ ...base, items: Array.from({ length: 300 }, () => line(1)) })).toBeNull()
    expect(await errorOf({ ...base, items: Array.from({ length: 301 }, () => line(1)) })).toBe('errors.order.itemsMax')
  })
})
