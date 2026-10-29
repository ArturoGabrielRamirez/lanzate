/**
 * Buyer data the public storefront sends — pure rules (sales-full-audit-2026-10-28.md, A6)
 *
 * The product page and the order tracking page are public, so what they send
 * to the browser is readable by anyone. These cover the two pure pieces that
 * decide it:
 * - toStorefrontVariant: a product-page variant without cost, barcode or
 *   per-branch stock, keeping the total for the stock line;
 * - pickBuyerEventState / getOrderEventContext: the buyer's timeline never
 *   carries or shows free text (internal notes, cancellation reasons).
 */

import { describe, expect, it } from 'bun:test'

import type { OrderTrackingEvent } from '@/features/storefront/types/tracking.types'
import { BUYER_VISIBLE_EVENT_TYPES, pickBuyerEventState } from '@/features/storefront/utils/buyer-order-events'
import { getOrderEventContext } from '@/features/storefront/utils/get-order-event-context'
import { toStorefrontVariant } from '@/features/storefront/utils/to-storefront-variant'

const VARIANT = {
  id: 'v1',
  productId: 'p1',
  sku: 'REMERA-ROJA-M',
  price: 1000,
  attributeValues: [{ value: 'Rojo', attribute: { name: 'Color', type: 'COLOR' as const } }],
  inventory: [
    { quantity: 12, lowStockThreshold: 5 },
    { quantity: 3, lowStockThreshold: 2 },
  ],
}

describe('toStorefrontVariant', () => {
  it('keeps only what the selector and "Add to cart" use', () => {
    const result = toStorefrontVariant({ ...VARIANT, cost: 400, barcode: '7790001', inventory: VARIANT.inventory } as typeof VARIANT)

    expect(Object.keys(result).sort()).toEqual(
      ['activeEventName', 'activeEventPrice', 'attributeValues', 'id', 'price', 'productId', 'sku', 'stock'].sort(),
    )
    expect(JSON.stringify(result)).not.toContain('400')
    expect(JSON.stringify(result)).not.toContain('7790001')
  })

  it('sends the total across branches with the first row threshold, like the stock line computed before', () => {
    expect(toStorefrontVariant(VARIANT).stock).toEqual({ quantity: 15, lowStockThreshold: 5 })
  })

  it('has no stock line when the variant has no stock rows', () => {
    expect(toStorefrontVariant({ ...VARIANT, inventory: [] }).stock).toBeNull()
  })

  it('carries the promo price only when a sale event applies', () => {
    expect(toStorefrontVariant(VARIANT, { effectivePrice: 800, eventName: 'Hot Sale' })).toMatchObject({
      activeEventPrice: 800,
      activeEventName: 'Hot Sale',
    })
    expect(toStorefrontVariant(VARIANT, { effectivePrice: 1000, eventName: null })).toMatchObject({
      activeEventPrice: null,
      activeEventName: null,
    })
    expect(toStorefrontVariant(VARIANT)).toMatchObject({ activeEventPrice: null, activeEventName: null })
  })
})

describe('buyer timeline events', () => {
  it('internal notes are not a buyer-visible event type', () => {
    expect(BUYER_VISIBLE_EVENT_TYPES as readonly string[]).not.toContain('NOTE_ADDED')
  })

  it('pickBuyerEventState keeps only the state keys the timeline reads', () => {
    expect(
      pickBuyerEventState({
        lifecycleStatus: 'CANCELLED',
        reasonCode: 'OTHER',
        reasonText: 'Cliente pesado, no venderle',
        amount: 500,
      }),
    ).toEqual({ lifecycleStatus: 'CANCELLED' })
    expect(pickBuyerEventState({ subStatus: 'READY', fulfillmentStatus: 'PENDING', trackingNote: 'x' })).toEqual({
      subStatus: 'READY',
      fulfillmentStatus: 'PENDING',
    })
  })

  it('pickBuyerEventState returns null when nothing is left, or for non-objects', () => {
    expect(pickBuyerEventState({ reasonText: 'interno' })).toBeNull()
    expect(pickBuyerEventState(null)).toBeNull()
    expect(pickBuyerEventState('OPEN')).toBeNull()
    expect(pickBuyerEventState(['OPEN'])).toBeNull()
  })

  it('getOrderEventContext builds the text from the state, never from a note', () => {
    const t = ((key: string) => `t:${key}`) as unknown as Parameters<typeof getOrderEventContext>[1]
    const event = {
      id: 'e1',
      eventType: 'PAYMENT_UPDATED',
      createdAt: '2026-01-01T10:00:00.000Z',
      from: null,
      to: { paymentStatus: 'PAID' },
      note: 'Payment-method surcharge recalculated with the method actually used.',
    } as OrderTrackingEvent

    expect(getOrderEventContext(event, t)).toBe('t:paymentStatusContext.PAID')
  })
})
