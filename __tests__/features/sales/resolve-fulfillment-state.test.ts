/**
 * Resolve Fulfillment State — Unit Tests
 *
 * A paid POS pickup is handed over at checkout, except when the customer
 * picks it up at another branch (M3): then it waits for that branch.
 */

import { describe, expect, it } from 'bun:test'

import { resolveFulfillmentState } from '@/features/sales/utils/resolve-fulfillment-state'

describe('resolveFulfillmentState', () => {
  it('a paid pickup at the till is picked up at checkout', () => {
    expect(resolveFulfillmentState('PAID', 'PICKUP', undefined, 'POS')).toEqual({
      status: 'COMPLETED',
      pickupStatus: 'PICKED_UP',
      deliveryStatus: null,
    })
  })

  it('a paid pickup at another branch waits for that branch', () => {
    expect(resolveFulfillmentState('PAID', 'PICKUP', undefined, 'POS', true)).toEqual({
      status: 'PENDING',
      pickupStatus: 'IN_PREPARATION',
      deliveryStatus: null,
    })
  })

  it('pickup elsewhere does not change delivery or unpaid sales', () => {
    expect(resolveFulfillmentState('PAID', 'DELIVERY', undefined, 'POS', true).deliveryStatus).toBe('AWAITING_COURIER')
    expect(resolveFulfillmentState('UNPAID', 'PICKUP', undefined, 'POS', true).status).toBe('PENDING')
  })
})
