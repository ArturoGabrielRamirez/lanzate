/**
 * Update order fulfillment guards — Integration Tests (sales-m29-fulfillment-transitions.md, audit M29)
 *
 * The fulfillment used to be looked up by its id alone, so a store employee
 * could move another store's fulfillment by sending their own order's id with
 * it; and any status could be set, including back from "picked up". Now the
 * fulfillment has to be of the order, the step has to be in the table, and of
 * two people moving the same fulfillment at once only the first one does.
 *
 * Against the real dev DB, with orders and fulfillments created directly.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { updateOrderFulfillmentData } from '@/features/sales/data/update-order-fulfillment.data'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import { prisma } from '@/lib/prisma'

import type { DeliveryStatus, FulfillmentStatus, FulfillmentType, PickupStatus } from '@prisma/client'

const OWNER_EMAIL = 'fulfillment-guards-test@example.com'

let userId: string
let storeA: { id: string; branchId: string }
let storeB: { id: string; branchId: string }
let saleNumber = 0

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** Awaits a call and returns its error message, or null. Never use expect().rejects here (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

/** A paid order with one fulfillment in the given state. */
async function orderWith(
  store: { id: string; branchId: string },
  fulfillment: { type: FulfillmentType; status: FulfillmentStatus; pickupStatus?: PickupStatus; deliveryStatus?: DeliveryStatus },
) {
  const order = await prisma.order.create({
    data: {
      storeId: store.id,
      branchId: store.branchId,
      channel: 'POS',
      saleNumber: ++saleNumber,
      subtotal: 100,
      total: 100,
      paymentStatus: 'PAID',
      fulfillments: { create: { branchId: store.branchId, ...fulfillment } },
    },
    include: { fulfillments: true },
  })
  return { orderId: order.id, fulfillmentId: order.fulfillments[0].id }
}

function fulfillmentOf(fulfillmentId: string) {
  return prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'fulfillment-guards', supabaseId: 'fulfillment-guards' } })
  const a = await prisma.store.create({ data: { name: 'Guards A', subdomain: 'fulfillment-guards-a', ownerId: user.id } })
  const b = await prisma.store.create({ data: { name: 'Guards B', subdomain: 'fulfillment-guards-b', ownerId: user.id } })
  const branchA = await prisma.branch.create({ data: { name: 'Centro', storeId: a.id, isMain: true } })
  const branchB = await prisma.branch.create({ data: { name: 'Centro', storeId: b.id, isMain: true } })
  userId = user.id
  storeA = { id: a.id, branchId: branchA.id }
  storeB = { id: b.id, branchId: branchB.id }
})

afterAll(async () => {
  await cleanup()
})

describe('the fulfillment has to be of the order', () => {
  it('another store\'s fulfillment is "not found" and stays as it was', async () => {
    const own = await orderWith(storeA, { type: 'PICKUP', status: 'PENDING', pickupStatus: 'IN_PREPARATION' })
    const other = await orderWith(storeB, { type: 'DELIVERY', status: 'IN_PROGRESS', deliveryStatus: 'IN_TRANSIT' })

    const error = await rejectionOf(updateOrderFulfillmentService({
      orderId: own.orderId,
      fulfillmentId: other.fulfillmentId,
      deliveryStatus: 'DELIVERED',
      actorUserId: userId,
    }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.NOT_FOUND)
    const untouched = await fulfillmentOf(other.fulfillmentId)
    expect(untouched.status).toBe('IN_PROGRESS')
    expect(untouched.deliveryStatus).toBe('IN_TRANSIT')
    expect(await prisma.orderEvent.count({ where: { orderId: { in: [own.orderId, other.orderId] } } })).toBe(0)
  })
})

describe('only the steps in the table', () => {
  it('a picked-up order cannot go back to preparing', async () => {
    const sale = await orderWith(storeA, { type: 'PICKUP', status: 'COMPLETED', pickupStatus: 'PICKED_UP' })

    const error = await rejectionOf(updateOrderFulfillmentService({
      ...sale,
      pickupStatus: 'IN_PREPARATION',
      actorUserId: userId,
    }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
    expect((await fulfillmentOf(sale.fulfillmentId)).status).toBe('COMPLETED')
  })

  it('carrier and tracking only travel with the dispatch', async () => {
    const sale = await orderWith(storeA, { type: 'DELIVERY', status: 'IN_PROGRESS', deliveryStatus: 'IN_TRANSIT' })

    const error = await rejectionOf(updateOrderFulfillmentService({
      ...sale,
      deliveryStatus: 'DELIVERED',
      trackingNumber: 'OTHER-123',
      actorUserId: userId,
    }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
  })

  it('a pay-later pickup (no sub-status) is handed over, its status worked out on the server, and the order closes', async () => {
    const sale = await orderWith(storeA, { type: 'PICKUP', status: 'PENDING' })

    await updateOrderFulfillmentService({ ...sale, pickupStatus: 'PICKED_UP', actorUserId: userId })

    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    expect(fulfillment.status).toBe('COMPLETED')
    expect(fulfillment.pickupStatus).toBe('PICKED_UP')
    expect(fulfillment.completedAt).not.toBeNull()
    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } })
    expect(order.lifecycleStatus).toBe('COMPLETED')
    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'FULFILLMENT_UPDATED' } })
    expect(event.from).toEqual({ fulfillmentStatus: 'PENDING', subStatus: null })
    expect(event.to).toEqual({ fulfillmentStatus: 'COMPLETED', subStatus: 'PICKED_UP' })
  })

  it('a dispatch keeps carrier and tracking', async () => {
    const sale = await orderWith(storeA, { type: 'DELIVERY', status: 'PENDING', deliveryStatus: 'AWAITING_COURIER' })

    await updateOrderFulfillmentService({ ...sale, deliveryStatus: 'IN_TRANSIT', carrier: 'Andreani', trackingNumber: 'AN-1', actorUserId: userId })

    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    expect(fulfillment.status).toBe('IN_PROGRESS')
    expect(fulfillment.deliveryStatus).toBe('IN_TRANSIT')
    expect(fulfillment.carrier).toBe('Andreani')
    expect(fulfillment.trackingNumber).toBe('AN-1')
    expect(fulfillment.startedAt).not.toBeNull()
  })
})

describe('"volvió al local" (M29 resto): a delivery in transit goes back to awaiting courier', () => {
  it('moves back to AWAITING_COURIER (PENDING) with an optional reason, noted apart from the move', async () => {
    const sale = await orderWith(storeA, { type: 'DELIVERY', status: 'IN_PROGRESS', deliveryStatus: 'IN_TRANSIT' })

    await updateOrderFulfillmentService({ ...sale, deliveryStatus: 'AWAITING_COURIER', reason: 'Volvió al local', actorUserId: userId })

    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    expect(fulfillment.status).toBe('PENDING')
    expect(fulfillment.deliveryStatus).toBe('AWAITING_COURIER')
    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } })
    expect(order.lifecycleStatus).toBe('OPEN')
    const note = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'NOTE_ADDED' } })
    expect(note.message).toBe('Volvió al local')
    expect(note.metadata).toMatchObject({ fulfillmentMoveReason: { fulfillmentId: sale.fulfillmentId, toSubStatus: 'AWAITING_COURIER' } })
  })

  it('without a reason, the move still happens — no NOTE_ADDED', async () => {
    const sale = await orderWith(storeA, { type: 'DELIVERY', status: 'IN_PROGRESS', deliveryStatus: 'ARRIVING' })

    await updateOrderFulfillmentService({ ...sale, deliveryStatus: 'AWAITING_COURIER', actorUserId: userId })

    expect((await fulfillmentOf(sale.fulfillmentId)).deliveryStatus).toBe('AWAITING_COURIER')
    expect(await prisma.orderEvent.count({ where: { orderId: sale.orderId, type: 'NOTE_ADDED' } })).toBe(0)
  })

  it('anything other than IN_TRANSIT/ARRIVING still cannot go to AWAITING_COURIER', async () => {
    const sale = await orderWith(storeA, { type: 'DELIVERY', status: 'PENDING', deliveryStatus: 'AWAITING_COURIER' })

    const error = await rejectionOf(updateOrderFulfillmentService({ ...sale, deliveryStatus: 'AWAITING_COURIER', actorUserId: userId }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
  })
})

describe('two people moving the same fulfillment at once', () => {
  it('they go one after the other, each checked against what the first one left', async () => {
    const sale = await orderWith(storeA, { type: 'PICKUP', status: 'IN_PROGRESS', pickupStatus: 'READY_FOR_PICKUP' })

    const results = await Promise.all([
      rejectionOf(updateOrderFulfillmentService({ ...sale, pickupStatus: 'PICKED_UP', actorUserId: userId })),
      rejectionOf(updateOrderFulfillmentService({ ...sale, pickupStatus: 'IN_PREPARATION', actorUserId: userId })),
    ])

    // The order lock (D7) lines them up: "picked up" first leaves nothing the
    // second may do (closed); "not ready" first still allows "picked up" from
    // there. Never a step applied over a state it wasn't checked against.
    const events = await prisma.orderEvent.findMany({ where: { orderId: sale.orderId, type: 'FULFILLMENT_UPDATED' }, orderBy: { createdAt: 'asc' } })
    const failures = results.filter((r) => r !== null)
    expect(events).toHaveLength(2 - failures.length)
    for (const failure of failures) {
      expect<string[]>([ORDER_ERROR_MESSAGES.FULFILLMENT_CHANGED, ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED]).toContain(failure as string)
    }
    // Each step started where the previous one ended
    for (let i = 1; i < events.length; i++) {
      expect((events[i].from as { subStatus: string }).subStatus).toBe((events[i - 1].to as { subStatus: string }).subStatus)
    }
    expect((await fulfillmentOf(sale.fulfillmentId)).pickupStatus).toBe('PICKED_UP')
  })
})

describe('the update itself only applies to the state it was read in', () => {
  const toPickedUp = { field: 'pickupStatus', from: 'READY_FOR_PICKUP', to: 'PICKED_UP', status: 'COMPLETED' } as const

  it('does not move it once someone else did (stale sub-status or status)', async () => {
    const sale = await orderWith(storeA, { type: 'PICKUP', status: 'IN_PROGRESS', pickupStatus: 'IN_PREPARATION' })

    const staleSubStatus = await updateOrderFulfillmentData(prisma, { ...sale, fromStatus: 'IN_PROGRESS', transition: toPickedUp })
    const staleStatus = await updateOrderFulfillmentData(prisma, { ...sale, fromStatus: 'PENDING', transition: { ...toPickedUp, from: 'IN_PREPARATION' } })

    expect(staleSubStatus).toBe(false)
    expect(staleStatus).toBe(false)
    expect((await fulfillmentOf(sale.fulfillmentId)).pickupStatus).toBe('IN_PREPARATION')
  })

  it('does not move the fulfillment of another order', async () => {
    const own = await orderWith(storeA, { type: 'PICKUP', status: 'IN_PROGRESS', pickupStatus: 'READY_FOR_PICKUP' })
    const other = await orderWith(storeB, { type: 'PICKUP', status: 'IN_PROGRESS', pickupStatus: 'READY_FOR_PICKUP' })

    const moved = await updateOrderFulfillmentData(prisma, { orderId: own.orderId, fulfillmentId: other.fulfillmentId, fromStatus: 'IN_PROGRESS', transition: toPickedUp })

    expect(moved).toBe(false)
    expect((await fulfillmentOf(other.fulfillmentId)).status).toBe('IN_PROGRESS')
  })

  it('a stored null sub-status is filtered as null, not dropped', async () => {
    const sale = await orderWith(storeA, { type: 'PICKUP', status: 'PENDING', pickupStatus: 'READY_FOR_PICKUP' })

    // Read as "no sub-status" but it has one now: must not match
    const moved = await updateOrderFulfillmentData(prisma, { ...sale, fromStatus: 'PENDING', transition: { ...toPickedUp, from: null } })

    expect(moved).toBe(false)
  })
})
