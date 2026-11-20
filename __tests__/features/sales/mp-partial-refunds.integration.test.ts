/**
 * Partial MercadoPago refunds — Integration Tests (sales-full-audit-2026-10-28.md, A1-MP)
 *
 * A MercadoPago payment can now be given back in parts through MP's API. One
 * OrderRefund row per refund at MP: recorded PENDING with its
 * X-Idempotency-Key before MP is asked, closed with MP's refund id and amount
 * after. These tests cover:
 * - what is sent to MP (empty body for the whole payment, `{ amount }` for a
 *   part, a key per refund) and the per-payment ceiling;
 * - a double click (the second gets "in progress" and MP is asked once);
 * - a timeout (the refund stays PENDING and a later retry reuses the key);
 * - MP refusing a partial refund;
 * - the webhook side (recordMpRefundsData): closing our PENDING refund instead
 *   of adding another, recording panel refunds one by one, never twice.
 *
 * Against the real dev DB. Only the `mercadopago` module is replaced.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

// --- MP PaymentRefund.create mock — one scripted response per call ---
type CreateArgs = { payment_id: number; body: { amount?: number }; requestOptions?: { idempotencyKey?: string } }
type ScriptedResponse = {
  delayMs?: number
  /** Runs before answering — e.g. the webhook arriving while MP answers. */
  before?: () => Promise<void>
  result: { id: number; amount?: number } | { error: unknown }
}
let responses: ScriptedResponse[] = []
let calls: CreateArgs[] = []

mock.module('mercadopago', () => ({
  PaymentRefund: class {
    async create(args: CreateArgs) {
      calls.push(args)
      const next = responses.shift()
      if (!next) throw new Error('unexpected PaymentRefund.create call')
      if (next.delayMs) await new Promise((resolve) => setTimeout(resolve, next.delayMs))
      if (next.before) await next.before()
      if ('error' in next.result) throw next.result.error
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
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recordMpRefundsData } from '@/features/sales/data/record-mp-refunds.data'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'mp-partial-refunds-test@example.com'

let userId: string
let storeId: string
let branchId: string
let saleNumber = 0
/** MP refund ids are unique across the whole table: each test run uses its own range. */
let nextMpRefundId = Date.now() * 10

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

/** Awaits a call and returns its error message, or null. Never use expect().rejects here (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

/** A paid $100 order with one CAPTURED MercadoPago payment — built directly, the sale path isn't under test. */
async function createMpPaidOrder() {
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
      method: 'MERCADOPAGO',
      provider: 'MERCADOPAGO',
      status: 'CAPTURED',
      amount: new Prisma.Decimal(100),
      paidAt: new Date(),
      mpPaymentId: `mp-partial-${order.id}`,
    },
  })
  return { orderId: order.id, paymentId: payment.id }
}

function refundsOf(orderId: string) {
  return prisma.orderRefund.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } })
}

const ok = (amount: number) => ({ result: { id: ++nextMpRefundId, amount } })
const networkError = () => ({ result: { error: new TypeError('fetch failed') } })

/** recordMpRefundsData as the webhook runs it: in a transaction, under the order lock. */
function webhookReports(
  orderId: string,
  paymentId: string,
  mp: { refundedCents: number; refunds: { id?: number; amount?: number; status?: string }[] },
) {
  return prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)
    return recordMpRefundsData(tx, {
      orderId,
      orderPaymentId: paymentId,
      paymentAmount: new Prisma.Decimal(100),
      currency: 'ARS',
      mpStatus: 'approved',
      refundedCents: mp.refundedCents,
      mpRefunds: mp.refunds,
    })
  })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'mp-partial-refunds', supabaseId: 'mp-partial-refunds' } })
  const store = await prisma.store.create({ data: { name: 'MP Partial Refunds', subdomain: 'mp-partial-refunds-test', ownerId: user.id } })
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
  responses = []
  calls = []
})

describe('processMpRefundService — partial refunds', () => {
  it('gives the payment back in parts, one row per MP refund, until nothing is left', async () => {
    const { orderId } = await createMpPaidOrder()

    responses = [ok(30)]
    const first = await processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(30), actorUserId: userId })
    expect(calls[0].body).toEqual({ amount: 30 })
    expect(first.amount).toBe(30)

    // The rest, without an amount: MP is still asked for the amount, the payment isn't whole anymore
    responses = [ok(70)]
    await processMpRefundService(orderId, storeId, { actorUserId: userId })
    expect(calls[1].body).toEqual({ amount: 70 })

    // A key per refund, so a retry is the same refund and a new one isn't
    expect(calls[0].requestOptions?.idempotencyKey).toBeTruthy()
    expect(calls[0].requestOptions?.idempotencyKey).not.toBe(calls[1].requestOptions?.idempotencyKey)

    const refunds = await refundsOf(orderId)
    expect(refunds.map((r) => [r.status, r.amount.toNumber()])).toEqual([['SUCCEEDED', 30], ['SUCCEEDED', 70]])
    expect(refunds.every((r) => !!r.mpRefundId && !!r.idempotencyKey)).toBe(true)

    // Nothing left: refused before MP is asked
    expect(await rejectionOf(processMpRefundService(orderId, storeId, { actorUserId: userId }))).toBe(
      ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED,
    )
    expect(calls).toHaveLength(2)

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(order.paymentStatus).toBe('REFUNDED')
  })

  it('asks for the whole payment with an empty body when nothing was refunded yet', async () => {
    const { orderId } = await createMpPaidOrder()
    responses = [ok(100)]

    await processMpRefundService(orderId, storeId, { actorUserId: userId })

    expect(calls[0].body).toEqual({})
    expect((await refundsOf(orderId))[0].amount.toNumber()).toBe(100)
  })

  it('records the amount MercadoPago says it gave back', async () => {
    const { orderId } = await createMpPaidOrder()
    responses = [{ result: { id: ++nextMpRefundId, amount: 29.5 } }]

    await processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(30), actorUserId: userId })

    expect((await refundsOf(orderId))[0].amount.toNumber()).toBe(29.5)
  })

  it('refuses more than what is left of the payment, or of the order after a cash refund', async () => {
    const { orderId } = await createMpPaidOrder()
    responses = [ok(60)]
    await processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(60), actorUserId: userId })

    expect(
      await rejectionOf(processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(50), actorUserId: userId })),
    ).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_EXCEEDS_BALANCE)

    // $10 given back in cash by hand: only $30 left of the order
    await createOrderRefundService({ orderId, amount: new Prisma.Decimal(10), actorUserId: userId, reason: 'cash' })
    expect(
      await rejectionOf(processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(35), actorUserId: userId })),
    ).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_EXCEEDS_BALANCE)
    expect(calls).toHaveLength(1)
  })

  it('a double click asks MercadoPago once; the second click is told a refund is in progress', async () => {
    const { orderId } = await createMpPaidOrder()
    responses = [{ ...ok(30), delayMs: 300 }]

    const results = await Promise.allSettled([
      processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(30), actorUserId: userId }),
      processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(30), actorUserId: userId }),
    ])

    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_IN_PROGRESS)
    expect(calls).toHaveLength(1)
    const refunds = await refundsOf(orderId)
    expect(refunds).toHaveLength(1)
    expect(refunds[0].status).toBe('SUCCEEDED')
  })
})

describe('processMpRefundService — no answer from MercadoPago', () => {
  it('leaves the refund PENDING and retries it later with the same key', async () => {
    const { orderId } = await createMpPaidOrder()
    responses = [networkError()]

    expect(
      await rejectionOf(processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(40), actorUserId: userId })),
    ).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_UNCONFIRMED)
    const [pending] = await refundsOf(orderId)
    expect(pending.status).toBe('PENDING')

    // Right away it's still "in progress", and it keeps the money reserved
    expect(
      await rejectionOf(processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(10), actorUserId: userId })),
    ).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_IN_PROGRESS)
    expect(
      await rejectionOf(createOrderRefundService({ orderId, amount: new Prisma.Decimal(70), actorUserId: userId, reason: 'cash' })),
    ).toBe(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE)

    // Later, a new attempt finishes the old one (its amount, its key)
    await prisma.orderRefund.update({ where: { id: pending.id }, data: { createdAt: new Date(Date.now() - 3 * 60 * 1000) } })
    responses = [ok(40)]
    const retried = await processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(10), actorUserId: userId })

    expect(retried.resumed).toBe(true)
    expect(calls[1].body).toEqual({ amount: 40 })
    expect(calls[1].requestOptions?.idempotencyKey).toBe(calls[0].requestOptions?.idempotencyKey)
    const refunds = await refundsOf(orderId)
    expect(refunds).toHaveLength(1)
    expect(refunds[0].status).toBe('SUCCEEDED')
    expect(refunds[0].amount.toNumber()).toBe(40)
  })

  it('marks it FAILED when MercadoPago refuses a partial refund, and frees the amount', async () => {
    const { orderId } = await createMpPaidOrder()
    responses = [{ result: { error: { status: 400, message: 'bad request', cause: [{ code: '3024', description: 'partial refund unsupported' }] } } }]

    expect(
      await rejectionOf(processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(30), actorUserId: userId })),
    ).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_PARTIAL_NOT_SUPPORTED)
    expect((await refundsOf(orderId))[0].status).toBe('FAILED')

    // The whole payment still goes through
    responses = [ok(100)]
    await processMpRefundService(orderId, storeId, { actorUserId: userId })
    expect(calls[1].body).toEqual({})
  })
})

describe('recordMpRefundsData — the webhook side', () => {
  it('closes our PENDING refund with the MP refund of the same amount, instead of adding one', async () => {
    const { orderId, paymentId } = await createMpPaidOrder()
    responses = [networkError()]
    await rejectionOf(processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(40), actorUserId: userId }))

    const mpRefundId = ++nextMpRefundId
    const result = await webhookReports(orderId, paymentId, { refundedCents: 4000, refunds: [{ id: mpRefundId, amount: 40, status: 'approved' }] })

    // The test store has no shifts, so no MP_REVERSAL adjustment was written (stage 8b)
    expect(result).toEqual({ closedPending: true, recordedCents: 0, reversalShiftIds: [] })
    const refunds = await refundsOf(orderId)
    expect(refunds).toHaveLength(1)
    expect(refunds[0].status).toBe('SUCCEEDED')
    expect(refunds[0].mpRefundId).toBe(String(mpRefundId))
  })

  it('when the webhook arrives while MP answers, the API refund keeps the same single row', async () => {
    const { orderId, paymentId } = await createMpPaidOrder()
    const mpRefundId = ++nextMpRefundId
    responses = [
      {
        before: async () => {
          await webhookReports(orderId, paymentId, { refundedCents: 2500, refunds: [{ id: mpRefundId, amount: 25, status: 'approved' }] })
        },
        result: { id: mpRefundId, amount: 25 },
      },
    ]

    await processMpRefundService(orderId, storeId, { amount: new Prisma.Decimal(25), actorUserId: userId })

    const refunds = await refundsOf(orderId)
    expect(refunds).toHaveLength(1)
    expect(refunds[0].mpRefundId).toBe(String(mpRefundId))
    expect(refunds[0].amount.toNumber()).toBe(25)
  })

  it('records refunds made in the MP panel one by one, and never twice', async () => {
    const { orderId, paymentId } = await createMpPaidOrder()
    const [a, b] = [++nextMpRefundId, ++nextMpRefundId]

    await webhookReports(orderId, paymentId, { refundedCents: 3000, refunds: [{ id: a, amount: 30, status: 'approved' }] })
    const mp = { refundedCents: 5000, refunds: [{ id: a, amount: 30, status: 'approved' }, { id: b, amount: 20, status: 'approved' }] }
    await webhookReports(orderId, paymentId, mp)
    await webhookReports(orderId, paymentId, mp)

    const refunds = await refundsOf(orderId)
    expect(refunds.map((r) => [r.mpRefundId, r.amount.toNumber()])).toEqual([[String(a), 30], [String(b), 20]])
  })

  it('does not count again a refund recorded before refunds had ids', async () => {
    const { orderId, paymentId } = await createMpPaidOrder()
    // A webhook row from before A1-MP: the amount, no MP refund id
    await prisma.orderRefund.create({
      data: {
        orderId,
        orderPaymentId: paymentId,
        amount: new Prisma.Decimal(30),
        status: 'SUCCEEDED',
        processedAt: new Date(),
        metadata: { source: 'mp_webhook' },
      },
    })
    const [a, b] = [++nextMpRefundId, ++nextMpRefundId]

    await webhookReports(orderId, paymentId, {
      refundedCents: 5000,
      refunds: [{ id: a, amount: 30, status: 'approved' }, { id: b, amount: 20, status: 'approved' }],
    })

    const refunds = await refundsOf(orderId)
    expect(refunds.map((r) => r.amount.toNumber())).toEqual([30, 20])
    expect(refunds[1].mpRefundId).toBe(String(b))
  })
})
