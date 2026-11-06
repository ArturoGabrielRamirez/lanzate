/**
 * Revoke digital access — Integration Tests (M29 resto, opción b,
 * sales-m29-digital-revoke-completion.md)
 *
 * Making a digital fulfillment available is itself its terminal step
 * (status COMPLETED) — "Revocar acceso" no longer goes through
 * resolveFulfillmentTransition/updateOrderFulfillmentService, it has its own
 * service (revokeDigitalAccessService), which does NOT reopen the order
 * (business decision, 2026-11-04).
 *
 * Against the real dev DB, with orders and fulfillments created directly.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { revokeDigitalAccessService } from '@/features/sales/services/revoke-digital-access.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import { prisma } from '@/lib/prisma'

import type { DigitalStatus, FulfillmentStatus, FulfillmentType } from '@prisma/client'

const OWNER_EMAIL = 'revoke-digital-access-test@example.com'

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
  fulfillment: { type: FulfillmentType; status: FulfillmentStatus; digitalStatus?: DigitalStatus },
  paymentStatus: 'PAID' | 'UNPAID' = 'PAID',
) {
  const order = await prisma.order.create({
    data: {
      storeId: store.id,
      branchId: store.branchId,
      channel: 'POS',
      saleNumber: ++saleNumber,
      subtotal: 100,
      total: 100,
      paymentStatus,
      fulfillments: { create: { branchId: store.branchId, ...fulfillment } },
    },
    include: { fulfillments: true },
  })
  return { orderId: order.id, fulfillmentId: order.fulfillments[0].id }
}

function fulfillmentOf(fulfillmentId: string) {
  return prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })
}

function orderOf(orderId: string) {
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'revoke-digital-access', supabaseId: 'revoke-digital-access' } })
  const a = await prisma.store.create({ data: { name: 'Revoke A', subdomain: 'revoke-digital-access-a', ownerId: user.id } })
  const b = await prisma.store.create({ data: { name: 'Revoke B', subdomain: 'revoke-digital-access-b', ownerId: user.id } })
  const branchA = await prisma.branch.create({ data: { name: 'Centro', storeId: a.id, isMain: true } })
  const branchB = await prisma.branch.create({ data: { name: 'Centro', storeId: b.id, isMain: true } })
  userId = user.id
  storeA = { id: a.id, branchId: branchA.id }
  storeB = { id: b.id, branchId: branchB.id }
})

afterAll(async () => {
  await cleanup()
})

describe('the full real flow: made available (completes the order), then revoked (does not reopen it)', () => {
  it('makes it available, completes the order, revokes it, and the order stays COMPLETED', async () => {
    const sale = await orderWith(storeA, { type: 'DIGITAL', status: 'PENDING', digitalStatus: 'PENDING' })

    // Hallazgo A opción (b): AVAILABLE is terminal, the order completes right here
    await updateOrderFulfillmentService({ ...sale, digitalStatus: 'AVAILABLE', actorUserId: userId })
    const madeAvailable = await fulfillmentOf(sale.fulfillmentId)
    expect(madeAvailable.status).toBe('COMPLETED')
    expect(madeAvailable.digitalStatus).toBe('AVAILABLE')
    const completedOrder = await orderOf(sale.orderId)
    expect(completedOrder.lifecycleStatus).toBe('COMPLETED')
    const completedAt = completedOrder.completedAt

    await revokeDigitalAccessService({ ...sale, actorUserId: userId })

    const revoked = await fulfillmentOf(sale.fulfillmentId)
    expect(revoked.status).toBe('CANCELLED')
    expect(revoked.digitalStatus).toBe('REVOKED')
    expect(revoked.cancelledAt).not.toBeNull()

    // The order does NOT reopen — stays COMPLETED, completedAt untouched
    const afterRevoke = await orderOf(sale.orderId)
    expect(afterRevoke.lifecycleStatus).toBe('COMPLETED')
    expect(afterRevoke.completedAt?.getTime()).toBe(completedAt?.getTime())

    // Two FULFILLMENT_UPDATED events by now (made available, then revoked) — the last one is the revocation
    const events = await prisma.orderEvent.findMany({ where: { orderId: sale.orderId, type: 'FULFILLMENT_UPDATED' }, orderBy: { createdAt: 'asc' } })
    expect(events).toHaveLength(2)
    expect(events[1].from).toEqual({ fulfillmentStatus: 'COMPLETED', subStatus: 'AVAILABLE' })
    expect(events[1].to).toEqual({ fulfillmentStatus: 'CANCELLED', subStatus: 'REVOKED' })
  })

  it('also revokes a DELIVERED digital fulfillment (no code writes this sub-status today, created directly)', async () => {
    const sale = await orderWith(storeA, { type: 'DIGITAL', status: 'COMPLETED', digitalStatus: 'DELIVERED' })

    await revokeDigitalAccessService({ ...sale, actorUserId: userId })

    const revoked = await fulfillmentOf(sale.fulfillmentId)
    expect(revoked.status).toBe('CANCELLED')
    expect(revoked.digitalStatus).toBe('REVOKED')
  })
})

describe('rejected', () => {
  it('cannot revoke a PENDING digital fulfillment (not made available yet)', async () => {
    const sale = await orderWith(storeA, { type: 'DIGITAL', status: 'PENDING', digitalStatus: 'PENDING' })

    const error = await rejectionOf(revokeDigitalAccessService({ ...sale, actorUserId: userId }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
    expect((await fulfillmentOf(sale.fulfillmentId)).status).toBe('PENDING')
  })

  it('cannot revoke a non-DIGITAL fulfillment (defensive — the screen never offers it)', async () => {
    const sale = await orderWith(storeA, { type: 'PICKUP', status: 'COMPLETED' })

    const error = await rejectionOf(revokeDigitalAccessService({ ...sale, actorUserId: userId }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
  })

  it('a fulfillment of another order is "not found" (same scoping as M29)', async () => {
    const own = await orderWith(storeA, { type: 'DIGITAL', status: 'COMPLETED', digitalStatus: 'AVAILABLE' })
    const other = await orderWith(storeB, { type: 'DIGITAL', status: 'COMPLETED', digitalStatus: 'AVAILABLE' })

    const error = await rejectionOf(revokeDigitalAccessService({ orderId: own.orderId, fulfillmentId: other.fulfillmentId, actorUserId: userId }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.NOT_FOUND)
    expect((await fulfillmentOf(other.fulfillmentId)).digitalStatus).toBe('AVAILABLE')
  })
})

describe('two revocations of the same fulfillment at once', () => {
  it('one succeeds, the other loses the race — the order lock is taken before the read, so the loser always sees it already REVOKED (FULFILLMENT_TRANSITION_NOT_ALLOWED, not FULFILLMENT_CHANGED: there is no gap between reading and writing for it to race into)', async () => {
    const sale = await orderWith(storeA, { type: 'DIGITAL', status: 'COMPLETED', digitalStatus: 'AVAILABLE' })

    const results = await Promise.all([
      rejectionOf(revokeDigitalAccessService({ ...sale, actorUserId: userId })),
      rejectionOf(revokeDigitalAccessService({ ...sale, actorUserId: userId })),
    ])

    const failures = results.filter((r) => r !== null)
    expect(failures).toHaveLength(1)
    expect(failures[0]).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
    expect((await fulfillmentOf(sale.fulfillmentId)).digitalStatus).toBe('REVOKED')
    expect(await prisma.orderEvent.count({ where: { orderId: sale.orderId, type: 'FULFILLMENT_UPDATED' } })).toBe(1)
  })
})

describe('mixed fulfillment: revoking one does not affect the other', () => {
  it('a pending pickup keeps the order OPEN even after the digital one is revoked', async () => {
    const order = await prisma.order.create({
      data: {
        storeId: storeA.id,
        branchId: storeA.branchId,
        channel: 'POS',
        saleNumber: ++saleNumber,
        subtotal: 100,
        total: 100,
        paymentStatus: 'PAID',
        fulfillments: {
          create: [
            { branchId: storeA.branchId, type: 'PICKUP', status: 'PENDING', pickupStatus: 'IN_PREPARATION' },
            { branchId: storeA.branchId, type: 'DIGITAL', status: 'COMPLETED', digitalStatus: 'AVAILABLE' },
          ],
        },
      },
      include: { fulfillments: true },
    })
    const digitalFulfillment = order.fulfillments.find((f) => f.type === 'DIGITAL')!

    await revokeDigitalAccessService({ orderId: order.id, fulfillmentId: digitalFulfillment.id, actorUserId: userId })

    expect((await orderOf(order.id)).lifecycleStatus).toBe('OPEN')
  })
})
