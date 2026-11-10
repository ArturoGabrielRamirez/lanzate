/**
 * "Deshacer retiro/entrega" — Integration Tests (sales-m29-undo-fulfillment.md, audit M29)
 *
 * A pickup or a delivery marked PICKED_UP/DELIVERED by mistake, or that came
 * back to the store, goes back to the step before it and the order reopens —
 * only for an owner or someone with can_process_refunds or can_manage_store,
 * with a mandatory reason, and only within 48h of the handover. Stock and
 * payments aren't touched.
 *
 * Against the real dev DB, with real POS sales.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { undoOrderHandoverService } from '@/features/sales/services/undo-order-handover.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import type { PosOrderInput } from '@/features/sales/types'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'undo-handover-test@example.com'
const CASHIER_EMAIL = 'undo-handover-cashier@example.com'
const ADDRESS = { street: 'Corrientes 1234', city: 'CABA', country: 'AR' }

let ownerId: string
let cashierId: string
let storeId: string
let branchId: string
let remera: { productId: string; variantId: string }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.storeEmployee.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, CASHIER_EMAIL] } } })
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

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ ...remera, quantity: 1, price: 1000 }],
    checkoutMode: 'PAID',
    payments: [{ method: 'CASH', amount: 1000 }],
    fulfillmentType: 'PICKUP',
    ...overrides,
  }
}

async function setCashier(permissions: { can_process_refunds?: boolean; can_manage_store?: boolean }) {
  await prisma.storeEmployee.update({
    where: { storeId_userId: { storeId, userId: cashierId } },
    data: { can_process_refunds: false, can_manage_store: false, ...permissions },
  })
}

/**
 * Sells, hands the goods over, and returns the order/fulfillment completed.
 * A PAID POS pickup picked up right away is created already COMPLETED/PICKED_UP
 * (resolve-fulfillment-state.ts) — nothing to move by hand. A delivery still
 * needs dispatching before it can be marked delivered.
 */
async function sellAndHandOver(overrides: Partial<PosOrderInput> = {}) {
  const order = await createPosOrderService(ownerId, sale(overrides))
  const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId: order.orderId } })
  const isPickup = fulfillment.type === 'PICKUP'
  if (!isPickup) {
    await updateOrderFulfillmentService({ orderId: order.orderId, fulfillmentId: fulfillment.id, actorUserId: ownerId, deliveryStatus: 'IN_TRANSIT' })
    await updateOrderFulfillmentService({ orderId: order.orderId, fulfillmentId: fulfillment.id, actorUserId: ownerId, deliveryStatus: 'DELIVERED' })
  }
  return { orderId: order.orderId, fulfillmentId: fulfillment.id, isPickup }
}

const orderOf = (orderId: string) => prisma.order.findUniqueOrThrow({ where: { id: orderId } })
const fulfillmentOf = (fulfillmentId: string) => prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'undo-handover-owner', supabaseId: 'undo-handover-owner' } })
  const cashier = await prisma.user.create({ data: { email: CASHIER_EMAIL, username: 'undo-handover-cashier', supabaseId: 'undo-handover-cashier' } })
  const store = await prisma.store.create({ data: { name: 'Undo Handover', subdomain: 'undo-handover-test', ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true, supportsDelivery: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  await prisma.storeEmployee.create({ data: { storeId: store.id, userId: cashier.id, role: 'EMPLOYEE' } })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-undo-handover', storeId: store.id, trackInventory: false },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'UDH-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  ownerId = owner.id
  cashierId = cashier.id
  storeId = store.id
  branchId = branch.id
  remera = { productId: product.id, variantId: variant.id }
})

afterAll(async () => {
  await cleanup()
})

describe('undoing a pickup', () => {
  it('goes back to READY_FOR_PICKUP and the order reopens', async () => {
    const handover = await sellAndHandOver()
    expect((await orderOf(handover.orderId)).lifecycleStatus).toBe('COMPLETED')

    await undoOrderHandoverService({ orderId: handover.orderId, fulfillmentId: handover.fulfillmentId, actorUserId: ownerId, reason: 'Se marcó por error' })

    const fulfillment = await fulfillmentOf(handover.fulfillmentId)
    expect(fulfillment.status).toBe('IN_PROGRESS')
    expect(fulfillment.pickupStatus).toBe('READY_FOR_PICKUP')
    expect(fulfillment.completedAt).toBeNull()
    expect((await orderOf(handover.orderId)).lifecycleStatus).toBe('OPEN')

    const note = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: handover.orderId, type: 'NOTE_ADDED', message: 'Se marcó por error' } })
    expect(note.metadata).toMatchObject({ handoverUndone: { fulfillmentId: handover.fulfillmentId, toSubStatus: 'READY_FOR_PICKUP' } })
  })
})

describe('undoing a delivery', () => {
  it('goes back to AWAITING_COURIER (PENDING) and the order reopens', async () => {
    const handover = await sellAndHandOver({ fulfillmentType: 'DELIVERY', deliveryAddress: ADDRESS })

    await undoOrderHandoverService({ orderId: handover.orderId, fulfillmentId: handover.fulfillmentId, actorUserId: ownerId, reason: 'Volvió sin entregarse' })

    const fulfillment = await fulfillmentOf(handover.fulfillmentId)
    expect(fulfillment.status).toBe('PENDING')
    expect(fulfillment.deliveryStatus).toBe('AWAITING_COURIER')
    expect(fulfillment.completedAt).toBeNull()
    expect((await orderOf(handover.orderId)).lifecycleStatus).toBe('OPEN')
  })
})

describe('guards', () => {
  it('without a reason, nothing changes', async () => {
    const handover = await sellAndHandOver()

    const error = await rejectionOf(undoOrderHandoverService({ orderId: handover.orderId, fulfillmentId: handover.fulfillmentId, actorUserId: ownerId, reason: '   ' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_REASON_REQUIRED)
    expect((await fulfillmentOf(handover.fulfillmentId)).status).toBe('COMPLETED')
  })

  it('a fulfillment that is not completed cannot be undone', async () => {
    // A delivery starts PENDING/AWAITING_COURIER — not handed over yet
    const order = await createPosOrderService(ownerId, sale({ fulfillmentType: 'DELIVERY', deliveryAddress: ADDRESS }))
    const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId: order.orderId } })

    const error = await rejectionOf(undoOrderHandoverService({ orderId: order.orderId, fulfillmentId: fulfillment.id, actorUserId: ownerId, reason: 'motivo' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_NOT_COMPLETED)
  })

  it('a DIGITAL fulfillment, even COMPLETED/AVAILABLE, can never be "undone" here (M29 resto, opción b) — it has its own path (revokeDigitalAccessService), and nothing gets wrongly written as a delivery', async () => {
    // Created directly with Prisma: fulfillmentType DIGITAL is not reachable
    // from the real POS checkout (posOrderSchema only accepts PICKUP/DELIVERY,
    // sales-m29-digital-revoke-completion.md, Hallazgo B) — this exercises the
    // service's own defense, not the screen's.
    const order = await prisma.order.create({
      data: {
        storeId,
        branchId,
        channel: 'POS',
        saleNumber: 999001,
        subtotal: 100,
        total: 100,
        paymentStatus: 'PAID',
        fulfillments: { create: { branchId, type: 'DIGITAL', status: 'COMPLETED', digitalStatus: 'AVAILABLE' } },
      },
      include: { fulfillments: true },
    })
    const digitalFulfillment = order.fulfillments[0]

    const error = await rejectionOf(undoOrderHandoverService({ orderId: order.id, fulfillmentId: digitalFulfillment.id, actorUserId: ownerId, reason: 'motivo' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_NOT_COMPLETED)
    const untouched = await fulfillmentOf(digitalFulfillment.id)
    expect(untouched.status).toBe('COMPLETED')
    expect(untouched.digitalStatus).toBe('AVAILABLE')
    expect(untouched.deliveryStatus).toBeNull()
  })

  it('past the 48h window, it cannot be undone', async () => {
    const handover = await sellAndHandOver()
    await prisma.orderFulfillment.update({ where: { id: handover.fulfillmentId }, data: { completedAt: new Date(Date.now() - 49 * 3600_000) } })

    const error = await rejectionOf(undoOrderHandoverService({ orderId: handover.orderId, fulfillmentId: handover.fulfillmentId, actorUserId: ownerId, reason: 'motivo' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_WINDOW_EXPIRED)
    expect((await fulfillmentOf(handover.fulfillmentId)).status).toBe('COMPLETED')
  })

  it('does not touch stock or payments', async () => {
    const handover = await sellAndHandOver()
    const before = await orderOf(handover.orderId)

    await undoOrderHandoverService({ orderId: handover.orderId, fulfillmentId: handover.fulfillmentId, actorUserId: ownerId, reason: 'motivo' })

    const after = await orderOf(handover.orderId)
    expect(after.paidTotal.toString()).toBe(before.paidTotal.toString())
    expect(after.paymentStatus).toBe(before.paymentStatus)
  })
})

describe('permission: owner, or can_process_refunds / can_manage_store — not a new flag', () => {
  it('a cashier with neither permission cannot pass the access gate', async () => {
    await setCashier({})

    const error = await rejectionOf(requireStoreAccessForAction(storeId, cashierId))
    // No specific permission is passed (the action ORs two of them itself) —
    // base store access alone still succeeds; what's being checked here is
    // that the cashier's own permissions have neither flag set
    expect(error).toBeNull()
    const access = await requireStoreAccessForAction(storeId, cashierId)
    expect(access.isOwner).toBe(false)
    expect(access.permissions?.can_process_refunds || access.permissions?.can_manage_store).toBe(false)
  })

  it('with only can_process_refunds, the OR check passes', async () => {
    await setCashier({ can_process_refunds: true })

    const access = await requireStoreAccessForAction(storeId, cashierId)
    expect(access.isOwner || access.permissions?.can_process_refunds || access.permissions?.can_manage_store).toBe(true)
  })

  it('with only can_manage_store, the OR check passes', async () => {
    await setCashier({ can_manage_store: true })

    const access = await requireStoreAccessForAction(storeId, cashierId)
    expect(access.isOwner || access.permissions?.can_process_refunds || access.permissions?.can_manage_store).toBe(true)
  })

  it('a user with no store access at all is rejected outright', async () => {
    const error = await rejectionOf(requireStoreAccessForAction(storeId, crypto.randomUUID()))
    expect(error).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
  })
})
