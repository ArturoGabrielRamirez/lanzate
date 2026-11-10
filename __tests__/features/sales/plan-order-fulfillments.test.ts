/**
 * planOrderFulfillments (sales-digital-delivery-plan.md, fase 2)
 *
 * The server decides which lines are delivered digitally, from each product:
 * only physical → as the screen asked; only digital → one DIGITAL
 * fulfillment; both → the screen's pickup/delivery for the physical lines plus
 * a DIGITAL group for the digital ones.
 */
import { describe, expect, it } from 'bun:test'

import { DIGITAL_FULFILLMENT_GROUP } from '@/features/sales/constants/fulfillment'
import { planOrderFulfillments } from '@/features/sales/utils/plan-order-fulfillments'

const mug: { variantId: string; isDigital: boolean; fulfillmentGroup?: string } = { variantId: 'mug', isDigital: false }
const ebook: { variantId: string; isDigital: boolean; fulfillmentGroup?: string } = { variantId: 'ebook', isDigital: true }

describe('planOrderFulfillments', () => {
  it('leaves an all-physical order as the screen sent it', () => {
    const plan = planOrderFulfillments({
      items: [{ ...mug, fulfillmentGroup: 'later' }],
      requestedType: 'DELIVERY',
      useMixedFulfillment: true,
    })
    expect(plan.fulfillmentType).toBe('DELIVERY')
    expect(plan.useMixedFulfillment).toBe(true)
    expect(plan.items[0].fulfillmentGroup).toBe('later')
    expect(plan.hasDigital).toBe(false)
  })

  it('makes an all-digital order one DIGITAL fulfillment, whatever the screen asked', () => {
    const plan = planOrderFulfillments({
      items: [{ ...ebook, fulfillmentGroup: 'x' }],
      requestedType: 'DELIVERY',
      useMixedFulfillment: true,
    })
    expect(plan.fulfillmentType).toBe('DIGITAL')
    expect(plan.useMixedFulfillment).toBe(false)
    expect(plan.items[0].fulfillmentGroup).toBeUndefined()
    expect(plan.hasPhysical).toBe(false)
  })

  it('takes an all-digital order with no fulfillment sent (storefront)', () => {
    expect(planOrderFulfillments({ items: [ebook], requestedType: undefined, useMixedFulfillment: undefined }).fulfillmentType).toBe('DIGITAL')
  })

  it('splits a mixed order: the screen type for the physical lines, a digital group for the rest', () => {
    const plan = planOrderFulfillments({ items: [mug, ebook], requestedType: 'PICKUP', useMixedFulfillment: undefined })
    expect(plan.fulfillmentType).toBe('PICKUP')
    expect(plan.useMixedFulfillment).toBe(true)
    expect(plan.items.map((item) => item.fulfillmentGroup)).toEqual([undefined, DIGITAL_FULFILLMENT_GROUP])
  })

  it('reports a mixed order with no fulfillment sent, for the caller to reject', () => {
    const plan = planOrderFulfillments({ items: [mug, ebook], requestedType: undefined, useMixedFulfillment: undefined })
    expect(plan.fulfillmentType).toBeUndefined()
    expect(plan.hasPhysical).toBe(true)
  })
})
