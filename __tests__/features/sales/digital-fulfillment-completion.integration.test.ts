/**
 * Maybe complete order lifecycle, digital fulfillments — Integration Tests
 * (M29 resto, sales-m29-digital-revoke-completion.md)
 *
 * A digital fulfillment already CANCELLED/REVOKED (or EXPIRED) doesn't block
 * the rest of an order from completing — same standalone-terminal-state idea
 * reopen-cancelled-order.service.ts already uses for M23. Needed even with
 * Hallazgo A opción (b) (AVAILABLE is itself terminal/COMPLETED): a mixed
 * order can have its digital fulfillment revoked before its other
 * fulfillment finishes.
 *
 * Against the real dev DB, with orders and fulfillments created directly.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { prisma } from '@/lib/prisma'

import type { DigitalStatus, FulfillmentStatus, FulfillmentType, OrderPaymentStatus, PickupStatus } from '@prisma/client'

const OWNER_EMAIL = 'digital-fulfillment-completion-test@example.com'

let storeId: string
let branchId: string
let saleNumber = 0

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function orderWithFulfillments(
  paymentStatus: OrderPaymentStatus,
  fulfillments: Array<{ type: FulfillmentType; status: FulfillmentStatus; digitalStatus?: DigitalStatus; pickupStatus?: PickupStatus }>,
) {
  const order = await prisma.order.create({
    data: {
      storeId,
      branchId,
      channel: 'POS',
      saleNumber: ++saleNumber,
      subtotal: 100,
      total: 100,
      paymentStatus,
      fulfillments: { create: fulfillments.map((f) => ({ branchId, ...f })) },
    },
  })
  return order.id
}

const orderOf = (orderId: string) => prisma.order.findUniqueOrThrow({ where: { id: orderId } })

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'digital-completion', supabaseId: 'digital-completion' } })
  const store = await prisma.store.create({ data: { name: 'Digital Completion', subdomain: 'digital-fulfillment-completion-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  storeId = store.id
  branchId = branch.id
})

afterAll(async () => {
  await cleanup()
})

describe('a mixed order with a revoked digital fulfillment', () => {
  it('completes once the other fulfillment is COMPLETED, even though the digital one is CANCELLED/REVOKED', async () => {
    const orderId = await orderWithFulfillments('PAID', [
      { type: 'PICKUP', status: 'COMPLETED', pickupStatus: 'PICKED_UP' },
      { type: 'DIGITAL', status: 'CANCELLED', digitalStatus: 'REVOKED' },
    ])

    await maybeCompleteOrderLifecycle(prisma, orderId)

    const order = await orderOf(orderId)
    expect(order.lifecycleStatus).toBe('COMPLETED')
    expect(order.completedAt).not.toBeNull()
  })

  it('an EXPIRED digital fulfillment is treated the same way as REVOKED', async () => {
    const orderId = await orderWithFulfillments('PAID', [
      { type: 'PICKUP', status: 'COMPLETED', pickupStatus: 'PICKED_UP' },
      { type: 'DIGITAL', status: 'CANCELLED', digitalStatus: 'EXPIRED' },
    ])

    await maybeCompleteOrderLifecycle(prisma, orderId)

    expect((await orderOf(orderId)).lifecycleStatus).toBe('COMPLETED')
  })

  it('does not complete if payment is not terminal yet', async () => {
    const orderId = await orderWithFulfillments('UNPAID', [
      { type: 'PICKUP', status: 'COMPLETED', pickupStatus: 'PICKED_UP' },
      { type: 'DIGITAL', status: 'CANCELLED', digitalStatus: 'REVOKED' },
    ])

    await maybeCompleteOrderLifecycle(prisma, orderId)

    expect((await orderOf(orderId)).lifecycleStatus).toBe('OPEN')
  })

  it('does not complete while the other fulfillment is still open', async () => {
    const orderId = await orderWithFulfillments('PAID', [
      { type: 'PICKUP', status: 'PENDING', pickupStatus: 'IN_PREPARATION' },
      { type: 'DIGITAL', status: 'CANCELLED', digitalStatus: 'REVOKED' },
    ])

    await maybeCompleteOrderLifecycle(prisma, orderId)

    expect((await orderOf(orderId)).lifecycleStatus).toBe('OPEN')
  })

  it('a digital fulfillment merely CANCELLED (order cancelled while it was still PENDING, not revoked) still blocks completion — only REVOKED/EXPIRED are exempt', async () => {
    const orderId = await orderWithFulfillments('PAID', [
      { type: 'PICKUP', status: 'COMPLETED', pickupStatus: 'PICKED_UP' },
      { type: 'DIGITAL', status: 'CANCELLED', digitalStatus: 'PENDING' },
    ])

    await maybeCompleteOrderLifecycle(prisma, orderId)

    expect((await orderOf(orderId)).lifecycleStatus).toBe('OPEN')
  })
})
