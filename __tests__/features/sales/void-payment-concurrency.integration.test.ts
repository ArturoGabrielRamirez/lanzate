/**
 * Voiding a payment locks the order — Integration Tests (sales-full-audit-2026-10-28.md,
 * M4 "resto"; plan: agent-os/audits/sales-m4-void-payment-lock.md)
 *
 * voidOrderPaymentData used to read the payment and the order without a lock,
 * unlike charging, cancelling, refunding and handing over. A void racing a
 * payment or a handover (D7) could leave the order completed with the voided
 * payment, or handed over without the unpaid-handover confirmation. It also
 * had no check against refunds already given back (M20: refunds belong to the
 * order, not to a payment), so voiding a payment that a refund already came
 * out of gave the money back twice.
 *
 * Against the real dev DB — a race can only be proven with real row locks.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service'
import type { PosOrderInput } from '@/features/sales/types'
import type { UpdateOrderFulfillmentActionInput } from '@/features/sales/types/order-management.types'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'void-payment-lock-test@example.com'

let userId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** A $1000 sale; "seña" ($600) unless overridden. Untracked stock — not under test here. */
function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 1, price: 1000 }],
    checkoutMode: 'PAID',
    payments: [{ method: 'CASH', amount: 1000 }],
    ...overrides,
  }
}

async function capturedPayments(orderId: string) {
  return prisma.orderPayment.findMany({ where: { orderId, status: 'CAPTURED' }, orderBy: { createdAt: 'asc' } })
}

function move(target: { orderId: string; fulfillmentId: string }, step: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>) {
  return updateOrderFulfillmentService({ ...target, ...step, actorUserId: userId })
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

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'void-payment-lock', supabaseId: 'void-payment-lock' } })
  const store = await prisma.store.create({ data: { name: 'Void Lock', subdomain: 'void-payment-lock-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }, { branchId: branch.id, method: 'CARD' }] })
  await prisma.storeCheckoutSettings.create({
    data: { storeId: store.id, payLaterEnabled: true, reservationsEnabled: true, multiplePaymentsEnabled: true },
  })
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-void-lock', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'VOID-LOCK-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  userId = user.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

describe('voiding a payment while the balance is collected', () => {
  /**
   * A $1000 RESERVED sale with a $600 seña, handed over early (unpaid handover,
   * D7) so the fulfillment is already COMPLETED — the only thing left for
   * maybeCompleteOrderLifecycle to complete the order is the balance.
   */
  async function reservedAndHandedOver() {
    const order = await createPosOrderService(
      userId,
      sale({ checkoutMode: 'RESERVED', fulfillmentType: 'PICKUP', payments: [{ method: 'CASH', amount: 600 }] }),
    )
    const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId: order.orderId } })
    await updateOrderFulfillmentService({
      orderId: order.orderId,
      fulfillmentId: fulfillment.id,
      pickupStatus: 'PICKED_UP',
      confirmUnpaidHandover: true,
      actorUserId: userId,
    })
    const [seña] = await capturedPayments(order.orderId)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })).lifecycleStatus).toBe('OPEN')
    return { orderId: order.orderId, paymentId: seña.id }
  }

  it('charging first completes the order; voiding the voided-out seña afterward is rejected', async () => {
    const { orderId, paymentId } = await reservedAndHandedOver()

    await addOrderPaymentService(userId, storeId, { orderId, payments: [{ method: 'CASH', amount: 400 }] })

    const error = await rejectionOf(voidOrderPaymentService(userId, storeId, { orderId, paymentId }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.PAYMENT_VOID_ORDER_CLOSED)
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(saved).toMatchObject({ lifecycleStatus: 'COMPLETED', paymentStatus: 'PAID' })
    expect(await capturedPayments(orderId)).toHaveLength(2)
  })

  it('voiding first: the later payment sees the full balance, not what was left after the seña', async () => {
    const { orderId, paymentId } = await reservedAndHandedOver()

    await voidOrderPaymentService(userId, storeId, { orderId, paymentId })
    const result = await addOrderPaymentService(userId, storeId, { orderId, payments: [{ method: 'CASH', amount: 1000 }] })

    expect(result.paymentStatus).toBe('PAID')
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(saved.lifecycleStatus).toBe('COMPLETED')
    expect((await capturedPayments(orderId)).map((p) => p.amount.toNumber())).toEqual([1000])
  })

  it('at the same instant: never ends up completed with a voided payment, whichever one wins the lock', async () => {
    const { orderId, paymentId } = await reservedAndHandedOver()

    await Promise.allSettled([
      addOrderPaymentService(userId, storeId, { orderId, payments: [{ method: 'CASH', amount: 400 }] }),
      voidOrderPaymentService(userId, storeId, { orderId, paymentId }),
    ])

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    if (saved.lifecycleStatus === 'COMPLETED') {
      expect(['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']).toContain(saved.paymentStatus)
    }
  })
})

describe('voiding a payment while the order is handed over (D7)', () => {
  /** An UNPAID pickup sale, charged in full afterward — the fulfillment stays PENDING until handed over. */
  async function paidPickup() {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'UNPAID', payments: [], fulfillmentType: 'PICKUP' }))
    const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId: order.orderId } })
    await addOrderPaymentService(userId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }] })
    const [payment] = await capturedPayments(order.orderId)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })).lifecycleStatus).toBe('OPEN')
    return { orderId: order.orderId, fulfillmentId: fulfillment.id, paymentId: payment.id }
  }

  it('handing over first completes the order; the void sees it closed', async () => {
    const { orderId, fulfillmentId, paymentId } = await paidPickup()

    await move({ orderId, fulfillmentId }, { pickupStatus: 'PICKED_UP' })
    expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).lifecycleStatus).toBe('COMPLETED')

    const error = await rejectionOf(voidOrderPaymentService(userId, storeId, { orderId, paymentId }))
    expect(error).toBe(ORDER_ERROR_MESSAGES.PAYMENT_VOID_ORDER_CLOSED)
  })

  it('voiding first: the handover sees an unpaid order and asks for the D7 confirmation', async () => {
    const { orderId, fulfillmentId, paymentId } = await paidPickup()

    await voidOrderPaymentService(userId, storeId, { orderId, paymentId })

    const error = await rejectionOf(move({ orderId, fulfillmentId }, { pickupStatus: 'PICKED_UP' }))
    expect(error).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED)
    expect((await prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })).status).toBe('PENDING')
  })

  it('at the same instant: never hands the goods over without the D7 confirmation note', async () => {
    const { orderId, fulfillmentId, paymentId } = await paidPickup()

    await Promise.allSettled([
      move({ orderId, fulfillmentId }, { pickupStatus: 'PICKED_UP' }),
      voidOrderPaymentService(userId, storeId, { orderId, paymentId }),
    ])

    const fulfillment = await prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })
    if (fulfillment.status === 'COMPLETED') {
      const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
      expect(['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']).toContain(order.paymentStatus)
    }
  })
})

describe('double-click: two voids of the same payment', () => {
  it('lets only one through, with one PAYMENT_UPDATED event', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [payment] = await capturedPayments(order.orderId)
    // The seña itself already logged one at order creation — only the void's own counts
    const eventsBeforeVoid = await prisma.orderEvent.count({ where: { orderId: order.orderId, type: 'PAYMENT_UPDATED' } })

    const results = await Promise.allSettled([
      voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: payment.id }),
      voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: payment.id }),
    ])

    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(ORDER_ERROR_MESSAGES.PAYMENT_ALREADY_VOIDED)
    const eventsAfterVoid = await prisma.orderEvent.count({ where: { orderId: order.orderId, type: 'PAYMENT_UPDATED' } })
    expect(eventsAfterVoid - eventsBeforeVoid).toBe(1)
  })
})

describe('a refund already given back blocks voiding the payment it came out of', () => {
  it('a full refund blocks voiding the seña it came from', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [seña] = await capturedPayments(order.orderId)
    await createOrderRefundService({ orderId: order.orderId, amount: new Prisma.Decimal(600), actorUserId: userId, reason: 'devuelto' })

    const error = await rejectionOf(voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: seña.id }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.PAYMENT_VOID_REFUNDED)
    expect(await capturedPayments(order.orderId)).toHaveLength(1)
  })

  it('a partial refund only blocks voiding once what is left would dip below it', async () => {
    const order = await createPosOrderService(
      userId,
      sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 300 }, { method: 'CARD', amount: 300 }] }),
    )
    const [first, second] = await capturedPayments(order.orderId)
    await createOrderRefundService({ orderId: order.orderId, amount: new Prisma.Decimal(200), actorUserId: userId, reason: 'parcial' })

    // $300 still captured elsewhere covers the $200 refunded
    await voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: first.id })
    // now $0 captured elsewhere — doesn't cover it anymore
    const error = await rejectionOf(voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: second.id }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.PAYMENT_VOID_REFUNDED)
  })

  it('a MercadoPago refund still PENDING counts the same as a succeeded one', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [seña] = await capturedPayments(order.orderId)
    await prisma.orderRefund.create({ data: { orderId: order.orderId, amount: new Prisma.Decimal(600), status: 'PENDING', reason: 'mp refund on its way' } })

    const error = await rejectionOf(voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: seña.id }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.PAYMENT_VOID_REFUNDED)
  })

  it('no refunds: voiding works exactly as before', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [seña] = await capturedPayments(order.orderId)

    const result = await voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: seña.id })

    expect(result.paymentStatus).toBe('UNPAID')
  })
})

describe('payment events keep the real amount charged (bajo "montos falsos")', () => {
  /**
   * PAYMENT_UPDATED and PAYMENT_METHOD_CHANGED used to save `paidTotal: 0`
   * before and after, whatever was charged. Plan:
   * agent-os/audits/sales-bajo-event-paid-total.md
   */
  async function paidTotals(orderId: string, type: 'PAYMENT_UPDATED' | 'PAYMENT_METHOD_CHANGED') {
    const events = await prisma.orderEvent.findMany({ where: { orderId, type }, orderBy: { createdAt: 'asc' } })
    return events.map((e) => [
      (e.from as { paidTotal: number } | null)?.paidTotal,
      (e.to as { paidTotal: number } | null)?.paidTotal,
    ])
  }

  it('the seña, then the rest: 0 → 600, then 600 → 1000', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))

    await addOrderPaymentService(userId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 400 }] })

    expect(await paidTotals(order.orderId, 'PAYMENT_UPDATED')).toEqual([[0, 600], [600, 1000]])
  })

  it('changing the seña\'s method moves no money: 600 → 600', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [seña] = await capturedPayments(order.orderId)

    await changeOrderPaymentMethodService(userId, storeId, { orderId: order.orderId, paymentId: seña.id, newMethod: 'CARD' })

    expect(await paidTotals(order.orderId, 'PAYMENT_METHOD_CHANGED')).toEqual([[600, 600]])
  })

  it('voiding the seña: 600 → 0', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [seña] = await capturedPayments(order.orderId)

    await voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: seña.id })

    expect((await paidTotals(order.orderId, 'PAYMENT_UPDATED')).at(-1)).toEqual([600, 0])
  })
})

describe('voiding first, refunding after (already worked — stays fixed)', () => {
  it('a refund over what remains captured is rejected', async () => {
    const order = await createPosOrderService(userId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 600 }] }))
    const [seña] = await capturedPayments(order.orderId)
    await voidOrderPaymentService(userId, storeId, { orderId: order.orderId, paymentId: seña.id })

    const error = await rejectionOf(
      createOrderRefundService({ orderId: order.orderId, amount: new Prisma.Decimal(600), actorUserId: userId, reason: 'intento' }),
    )

    expect(error).toBe(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE)
  })
})
