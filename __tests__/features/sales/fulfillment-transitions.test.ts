/**
 * Fulfillment transitions — Unit Tests (sales-m29-fulfillment-transitions.md, audit M29)
 *
 * resolveFulfillmentTransition is the table of steps a store can take on a
 * fulfillment by hand. These cover every allowed step, the status each one
 * leaves, the fulfillments created without a sub-status, and the steps that
 * used to go through and no longer do (back from "delivered", cancelling a
 * pickup, dispatching an order still waiting for stock).
 */

import { describe, expect, it } from 'bun:test'

import type { FulfillmentTransitionRequest, FulfillmentTransitionState } from '@/features/sales/types/order-management.types'
import { resolveFulfillmentTransition } from '@/features/sales/utils/fulfillment-transitions'

const base = { deliveryStatus: null, pickupStatus: null, digitalStatus: null }

function pickup(status: FulfillmentTransitionState['status'], pickupStatus: FulfillmentTransitionState['pickupStatus']): FulfillmentTransitionState {
  return { ...base, type: 'PICKUP', status, pickupStatus }
}

function delivery(status: FulfillmentTransitionState['status'], deliveryStatus: FulfillmentTransitionState['deliveryStatus']): FulfillmentTransitionState {
  return { ...base, type: 'DELIVERY', status, deliveryStatus }
}

function digital(status: FulfillmentTransitionState['status'], digitalStatus: FulfillmentTransitionState['digitalStatus']): FulfillmentTransitionState {
  return { ...base, type: 'DIGITAL', status, digitalStatus }
}

function statusOf(current: FulfillmentTransitionState, request: FulfillmentTransitionRequest) {
  return resolveFulfillmentTransition(current, request)?.status ?? null
}

describe('allowed steps and the status they leave', () => {
  it('pickup: ready, picked up, and back to preparing', () => {
    expect(statusOf(pickup('PENDING', 'IN_PREPARATION'), { pickupStatus: 'READY_FOR_PICKUP' })).toBe('IN_PROGRESS')
    expect(statusOf(pickup('PENDING', 'IN_PREPARATION'), { pickupStatus: 'PICKED_UP' })).toBe('COMPLETED')
    expect(statusOf(pickup('IN_PROGRESS', 'READY_FOR_PICKUP'), { pickupStatus: 'PICKED_UP' })).toBe('COMPLETED')
    expect(statusOf(pickup('IN_PROGRESS', 'READY_FOR_PICKUP'), { pickupStatus: 'IN_PREPARATION' })).toBe('IN_PROGRESS')
    expect(statusOf(pickup('IN_PROGRESS', 'IN_PREPARATION'), { pickupStatus: 'READY_FOR_PICKUP' })).toBe('IN_PROGRESS')
  })

  it('delivery: dispatched, arriving, delivered', () => {
    expect(statusOf(delivery('PENDING', 'AWAITING_COURIER'), { deliveryStatus: 'IN_TRANSIT' })).toBe('IN_PROGRESS')
    expect(statusOf(delivery('IN_PROGRESS', 'IN_TRANSIT'), { deliveryStatus: 'ARRIVING' })).toBe('IN_PROGRESS')
    expect(statusOf(delivery('IN_PROGRESS', 'IN_TRANSIT'), { deliveryStatus: 'DELIVERED' })).toBe('COMPLETED')
    expect(statusOf(delivery('IN_PROGRESS', 'ARRIVING'), { deliveryStatus: 'DELIVERED' })).toBe('COMPLETED')
  })

  it('delivery: "volvió al local" — in transit or arriving goes back to awaiting courier (M29)', () => {
    expect(statusOf(delivery('IN_PROGRESS', 'IN_TRANSIT'), { deliveryStatus: 'AWAITING_COURIER' })).toBe('PENDING')
    expect(statusOf(delivery('IN_PROGRESS', 'ARRIVING'), { deliveryStatus: 'AWAITING_COURIER' })).toBe('PENDING')
  })

  it('digital: made available is itself the terminal step (M29 resto, opción b)', () => {
    expect(statusOf(digital('PENDING', 'PENDING'), { digitalStatus: 'AVAILABLE' })).toBe('COMPLETED')
  })

  it('reports the field and the sub-status as stored', () => {
    expect(resolveFulfillmentTransition(delivery('PENDING', 'AWAITING_COURIER'), { deliveryStatus: 'IN_TRANSIT' })).toEqual({
      field: 'deliveryStatus',
      from: 'AWAITING_COURIER',
      to: 'IN_TRANSIT',
      status: 'IN_PROGRESS',
    })
  })
})

describe('a fulfillment created without a sub-status (POS pay later or reserved)', () => {
  it('starts at the first step of its type', () => {
    expect(statusOf(pickup('PENDING', null), { pickupStatus: 'READY_FOR_PICKUP' })).toBe('IN_PROGRESS')
    expect(statusOf(pickup('PENDING', null), { pickupStatus: 'PICKED_UP' })).toBe('COMPLETED')
    expect(statusOf(delivery('PENDING', null), { deliveryStatus: 'IN_TRANSIT' })).toBe('IN_PROGRESS')
  })

  it('keeps the stored null as `from`, so the update filters on it', () => {
    expect(resolveFulfillmentTransition(pickup('PENDING', null), { pickupStatus: 'PICKED_UP' })?.from).toBeNull()
  })

  it('cannot skip ahead past the first step', () => {
    expect(statusOf(delivery('PENDING', null), { deliveryStatus: 'DELIVERED' })).toBeNull()
  })
})

describe('rejected steps', () => {
  it('nothing leaves a closed fulfillment — no going back from delivered or picked up', () => {
    expect(statusOf(pickup('COMPLETED', 'PICKED_UP'), { pickupStatus: 'IN_PREPARATION' })).toBeNull()
    expect(statusOf(pickup('COMPLETED', 'PICKED_UP'), { pickupStatus: 'READY_FOR_PICKUP' })).toBeNull()
    expect(statusOf(delivery('COMPLETED', 'DELIVERED'), { deliveryStatus: 'IN_TRANSIT' })).toBeNull()
    expect(statusOf(pickup('CANCELLED', 'IN_PREPARATION'), { pickupStatus: 'PICKED_UP' })).toBeNull()
    expect(statusOf(delivery('FAILED', 'IN_TRANSIT'), { deliveryStatus: 'DELIVERED' })).toBeNull()
    expect(statusOf(digital('CANCELLED', 'REVOKED'), { digitalStatus: 'AVAILABLE' })).toBeNull()
  })

  it('digital: "revocar acceso" is no longer a step of this table (M29 resto, opción b) — rejected even from the COMPLETED it itself just left, OPEN_STATUSES catches it before the table would', () => {
    expect(statusOf(digital('COMPLETED', 'AVAILABLE'), { digitalStatus: 'REVOKED' })).toBeNull()
    expect(statusOf(digital('COMPLETED', 'DELIVERED'), { digitalStatus: 'REVOKED' })).toBeNull()
  })

  it('an order waiting for stock is not dispatched or handed over by hand', () => {
    expect(statusOf(delivery('AWAITING_STOCK', null), { deliveryStatus: 'IN_TRANSIT' })).toBeNull()
    expect(statusOf(pickup('AWAITING_STOCK', null), { pickupStatus: 'PICKED_UP' })).toBeNull()
  })

  it('a delivery goes in order: no delivering before dispatching, no skipping steps', () => {
    expect(statusOf(delivery('PENDING', 'AWAITING_COURIER'), { deliveryStatus: 'DELIVERED' })).toBeNull()
    expect(statusOf(delivery('IN_PROGRESS', 'ARRIVING'), { deliveryStatus: 'IN_TRANSIT' })).toBeNull()
  })

  it('a step to where it already is', () => {
    expect(statusOf(pickup('IN_PROGRESS', 'READY_FOR_PICKUP'), { pickupStatus: 'READY_FOR_PICKUP' })).toBeNull()
    expect(statusOf(delivery('IN_PROGRESS', 'IN_TRANSIT'), { deliveryStatus: 'IN_TRANSIT' })).toBeNull()
  })

  it('another type\'s field, two fields, or none', () => {
    expect(statusOf(pickup('PENDING', 'IN_PREPARATION'), { deliveryStatus: 'IN_TRANSIT' })).toBeNull()
    expect(statusOf(delivery('PENDING', 'AWAITING_COURIER'), { digitalStatus: 'AVAILABLE' })).toBeNull()
    expect(statusOf(pickup('PENDING', 'IN_PREPARATION'), { pickupStatus: 'PICKED_UP', deliveryStatus: 'DELIVERED' })).toBeNull()
    expect(statusOf(pickup('PENDING', 'IN_PREPARATION'), {})).toBeNull()
  })

  it('digital: expired or revoked access cannot be given again', () => {
    expect(statusOf(digital('IN_PROGRESS', 'EXPIRED'), { digitalStatus: 'AVAILABLE' })).toBeNull()
    expect(statusOf(digital('PENDING', 'PENDING'), { digitalStatus: 'DELIVERED' })).toBeNull()
  })
})
