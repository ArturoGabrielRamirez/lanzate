/**
 * Concurrent refunds — Integration Tests (sales-full-audit-2026-10-28.md, A2)
 *
 * Two refunds submitted at the same time used to both read the same
 * "paid − already refunded" balance and both pass the check, recording more
 * than was paid. Same for the MercadoPago API refund: a double click got one
 * success and one "already refunded", and both recorded a SUCCEEDED refund.
 * Every writer now locks the order before checking (lockOrderForUpdateData).
 *
 * Against the real dev DB — a race can only be proven with real row locks.
 * Only the `mercadopago` module is replaced (same pattern as
 * mp-payment-verification.integration.test.ts).
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

// token-encryption reads this lazily on every call — the real .env value is a
// placeholder, so this test supplies a valid 32-byte key of its own.
process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

// --- MP PaymentRefund.create mock — one scripted response per call ---
type RefundResponse = { delayMs: number; result: { id: number } | 'ALREADY_REFUNDED' }
let refundResponses: RefundResponse[] = []

mock.module('mercadopago', () => ({
  PaymentRefund: class {
    async create() {
      const next = refundResponses.shift()
      if (!next) throw new Error('unexpected PaymentRefund.create call')
      await new Promise((resolve) => setTimeout(resolve, next.delayMs))
      if (next.result === 'ALREADY_REFUNDED') {
        throw Object.assign(new Error('Payment already refunded'), { cause: [{ code: '4037' }] })
      }
      return next.result
    }
  },
  MercadoPagoConfig: class {
    constructor(_opts: unknown) {}
  },
}))

import { processMpRefundService } from '@/features/marketplace/services/process-mp-refund.service'
import { encryptToken } from '@/features/marketplace/utils/token-encryption'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'refund-concurrency-test@example.com'

let userId: string
let storeId: string
let branchId: string
let saleNumber = 0

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** A paid $100 order with one CAPTURED payment — built directly, the sale path isn't under test. */
async function createPaidOrder(method: 'CASH' | 'MERCADOPAGO') {
  saleNumber += 1
  const order = await prisma.order.create({
    data: {
      storeId,
      branchId,
      channel: 'POS',
      saleNumber,
      userId,
      subtotal: new Prisma.Decimal(100),
      total: new Prisma.Decimal(100),
      paidTotal: new Prisma.Decimal(100),
      paymentStatus: 'PAID',
    },
  })
  const payment = await prisma.orderPayment.create({
    data: {
      orderId: order.id,
      method,
      status: 'CAPTURED',
      amount: new Prisma.Decimal(100),
      paidAt: new Date(),
      ...(method === 'MERCADOPAGO' ? { provider: 'MERCADOPAGO' as const, mpPaymentId: `refund-race-${order.id}` } : {}),
    },
  })
  return { orderId: order.id, paymentId: payment.id }
}

function succeededRefunds(orderId: string) {
  return prisma.orderRefund.findMany({ where: { orderId, status: 'SUCCEEDED' } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'refund-race', supabaseId: 'refund-race' } })
  const store = await prisma.store.create({ data: { name: 'Refund Race', subdomain: 'refund-concurrency-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', accessTokenEncrypted: encryptToken('fake-access-token') },
  })
  userId = user.id
  storeId = store.id
  branchId = branch.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  refundResponses = []
})

describe('createOrderRefundService — concurrent refunds', () => {
  it('lets only one of two simultaneous full refunds through', async () => {
    const { orderId } = await createPaidOrder('CASH')

    const results = await Promise.allSettled([
      createOrderRefundService({ orderId, amount: new Prisma.Decimal(100), actorUserId: userId, reason: 'tab 1' }),
      createOrderRefundService({ orderId, amount: new Prisma.Decimal(100), actorUserId: userId, reason: 'tab 2' }),
    ])

    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE)

    const refunds = await succeededRefunds(orderId)
    expect(refunds).toHaveLength(1)
    expect(refunds[0].amount.toNumber()).toBe(100)

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(order.paymentStatus).toBe('REFUNDED')
  })

  it('never lets simultaneous partial refunds add up to more than was paid', async () => {
    const { orderId } = await createPaidOrder('CASH')

    const results = await Promise.allSettled(
      [1, 2, 3].map((n) =>
        createOrderRefundService({ orderId, amount: new Prisma.Decimal(40), actorUserId: userId, reason: `partial ${n}` })
      )
    )

    // 40 + 40 fit in 100, a third 40 doesn't
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2)
    const total = (await succeededRefunds(orderId)).reduce((sum, r) => sum + r.amount.toNumber(), 0)
    expect(total).toBe(80)
  })
})

describe('processMpRefundService — double click', () => {
  it('records the refund once when the second click gets "already refunded" first', async () => {
    const { orderId } = await createPaidOrder('MERCADOPAGO')
    // Click 1's success arrives after click 2's "already refunded"
    refundResponses = [
      { delayMs: 300, result: { id: 9001 } },
      { delayMs: 0, result: 'ALREADY_REFUNDED' },
    ]

    const results = await Promise.allSettled([
      processMpRefundService(orderId, storeId, { actorUserId: userId }),
      processMpRefundService(orderId, storeId, { actorUserId: userId }),
    ])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const refunds = await succeededRefunds(orderId)
    expect(refunds).toHaveLength(1)
    expect(refunds[0].amount.toNumber()).toBe(100)
  })

  it('records the refund once when the success is recorded first', async () => {
    const { orderId } = await createPaidOrder('MERCADOPAGO')
    refundResponses = [
      { delayMs: 0, result: { id: 9002 } },
      { delayMs: 300, result: 'ALREADY_REFUNDED' },
    ]

    await Promise.allSettled([
      processMpRefundService(orderId, storeId, { actorUserId: userId }),
      processMpRefundService(orderId, storeId, { actorUserId: userId }),
    ])

    expect(await succeededRefunds(orderId)).toHaveLength(1)
  })

  it('does not ask MercadoPago again when the webhook already recorded the whole payment', async () => {
    const { orderId, paymentId } = await createPaidOrder('MERCADOPAGO')
    await prisma.orderRefund.create({
      data: {
        orderId,
        orderPaymentId: paymentId,
        amount: new Prisma.Decimal(100),
        status: 'SUCCEEDED',
        processedAt: new Date(),
        reason: 'MercadoPago refund (reported via webhook)',
        metadata: { source: 'mp_webhook' },
      },
    })
    refundResponses = [{ delayMs: 0, result: { id: 9003 } }]

    // Nothing is left of the payment (A1-MP): refused before MercadoPago is asked
    let message: string | null = null
    try {
      await processMpRefundService(orderId, storeId, { actorUserId: userId })
    } catch (error) {
      message = (error as Error).message
    }

    expect(message).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED)
    expect(refundResponses).toHaveLength(1)
    expect(await succeededRefunds(orderId)).toHaveLength(1)
  })

  it('still records the MP refund when only a cash refund (recorded by hand) exists', async () => {
    const { orderId } = await createPaidOrder('MERCADOPAGO')
    await createOrderRefundService({ orderId, amount: new Prisma.Decimal(30), actorUserId: userId, reason: 'cash back' })
    refundResponses = [{ delayMs: 0, result: { id: 9004 } }]

    await processMpRefundService(orderId, storeId, { actorUserId: userId })

    // A refund recorded by hand never moved money at MP — it must not hide the MP one
    expect(await succeededRefunds(orderId)).toHaveLength(2)
  })
})

describe('createOrderRefundService — never tied to a payment (M20)', () => {
  it('ignores a payment id sent along, even one of another order', async () => {
    const own = await createPaidOrder('CASH')
    const other = await createPaidOrder('MERCADOPAGO')

    // The field is gone from the input type; a hand-built request can still carry it
    const input = {
      orderId: own.orderId,
      amount: new Prisma.Decimal(20),
      actorUserId: userId,
      orderPaymentId: other.paymentId,
    } as Parameters<typeof createOrderRefundService>[0]
    const { refund } = await createOrderRefundService(input)

    expect(refund.orderPaymentId).toBeNull()
    // The other order's MP payment still shows as not given back
    expect(await prisma.orderRefund.count({ where: { orderPaymentId: other.paymentId } })).toBe(0)
  })
})
