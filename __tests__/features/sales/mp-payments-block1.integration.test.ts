/**
 * MercadoPago payments, block 1 — Integration Tests (agent-os/audits/sales-block1-mp-webhooks.md)
 *
 * Against the real dev DB, with the `mercadopago` module replaced by an
 * in-memory MercadoPago (payments by id, search by external_reference):
 *
 * - applyMpPaymentToOrderService: a payment only touches an order of the
 *   store whose account collected it (C2.2); a rejected attempt never
 *   overwrites the approved one (A4); two notifications at once deduct stock
 *   once; the amount recorded is what MercadoPago charged; another currency
 *   is not recorded; a second approved payment is recorded with a note
 *   (decisions 2-3); POS QR payments are left to the POS; refunds follow
 *   MercadoPago's refunded total, partial ones from its panel included (M19).
 * - handleMpOrderPaymentWebhookService: a transient failure asks for a retry
 *   and the resent body is processed; a processed one is a duplicate (C3).
 * - The webhook route reads user_id from the body (C2.4) and refuses to run
 *   without the webhook secret outside dev/test.
 * - reconcilePendingMpPaymentsService pays a pending order MercadoPago
 *   already approved (C3).
 */

import { createHmac } from 'node:crypto'

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64')

type FakeMpPayment = {
  id: number
  status: string
  status_detail?: string
  transaction_amount: number
  transaction_amount_refunded?: number
  currency_id: string
  external_reference?: string
  collector_id?: number
  date_approved?: string
}

const mpPayments = new Map<string, FakeMpPayment>()
let mpFailure: { status: number; message: string } | null = null

class FakeMpClient {
  constructor(_config?: unknown) {}
}

mock.module('mercadopago', () => ({
  MercadoPagoConfig: FakeMpClient,
  Payment: class {
    constructor(_config?: unknown) {}
    async get({ id }: { id: string }) {
      if (mpFailure) throw mpFailure
      const payment = mpPayments.get(String(id))
      if (!payment) throw { status: 404, message: 'Payment not found' }
      return payment
    }
    async search({ options }: { options: { external_reference: string } }) {
      if (mpFailure) throw mpFailure
      return { results: [...mpPayments.values()].filter((p) => p.external_reference === options.external_reference) }
    }
  },
  Preference: FakeMpClient,
  PreApproval: FakeMpClient,
  PaymentRefund: FakeMpClient,
  MerchantOrder: FakeMpClient,
  OAuth: FakeMpClient,
  Customer: FakeMpClient,
  CardToken: FakeMpClient,
}))

import { toMpPaymentData } from '@/features/billing/utils/getMercadoPagoPayment'
import { encryptToken } from '@/features/marketplace/utils/token-encryption'
import { applyMpPaymentToOrderService } from '@/features/sales/services/apply-mp-payment-to-order.service'
import { handleMpOrderPaymentWebhookService } from '@/features/sales/services/handle-mp-order-payment-webhook.service'
import { reconcilePendingMpPaymentsService } from '@/features/sales/services/reconcile-order-mp-payments.service'
import { getMpPaymentIssues } from '@/features/sales/utils/mp-payment-issues'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'mp-block1-test@example.com'
const SELLER_A = 4100001
const SELLER_B = 4100002

let storeA: { id: string; branchId: string }
let storeB: { id: string; branchId: string }
let connectionA: { storeId: string; mpSellerUserId: string | null; accessTokenEncrypted: string | null }
let saleNumber = 1
// Unique per run: the webhook route dedupes by body hash, and bodies carry the payment id
let nextMpId = (Date.now() % 1_000_000_000) * 10

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderPaymentWebhookEvent.deleteMany({ where: { payloadHash: { startsWith: 'block1-' } } })
  await prisma.orderPaymentWebhookEvent.deleteMany({ where: { payload: { path: ['user_id'], equals: SELLER_A } } })
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.notification.deleteMany({ where: { user: { email: OWNER_EMAIL } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** An open online order waiting for its MercadoPago payment (reference = order id). */
async function pendingOrder(store: { id: string; branchId: string }, total = 100, { withStock = false } = {}) {
  const order = await prisma.order.create({
    data: {
      storeId: store.id,
      branchId: store.branchId,
      channel: 'STOREFRONT',
      saleNumber: saleNumber++,
      subtotal: new Prisma.Decimal(total),
      total: new Prisma.Decimal(total),
    },
  })
  const payment = await prisma.orderPayment.create({
    data: {
      orderId: order.id,
      method: 'MERCADOPAGO',
      provider: 'MERCADOPAGO',
      status: 'PENDING',
      amount: new Prisma.Decimal(total),
      mpExternalReference: order.id,
      mpPreferenceId: `pref-${order.id}`,
    },
  })

  let variantId: string | null = null
  if (withStock) {
    const product = await prisma.product.create({
      data: { status: 'ACTIVE', name: 'Remera', slug: `remera-${order.id}`, storeId: store.id },
    })
    const variant = await prisma.productVariant.create({ data: { sku: `B1-${order.id}`, price: total / 2, productId: product.id, storeId: product.storeId } })
    variantId = variant.id
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId: store.branchId, quantity: 10 } })
    const fulfillment = await prisma.orderFulfillment.create({ data: { orderId: order.id, branchId: store.branchId, type: 'PICKUP' } })
    const item = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productId: product.id,
        variantId: variant.id,
        quantity: 2,
        currency: 'ARS',
        unitPrice: total / 2,
        price: total / 2,
        productNameSnapshot: 'Remera',
        lineSubtotal: total,
        lineTotal: total,
        fulfillmentId: fulfillment.id,
      },
    })
    await prisma.inventoryReservation.create({
      data: { orderId: order.id, orderItemId: item.id, branchId: store.branchId, variantId: variant.id, quantity: 2 },
    })
  }

  return { orderId: order.id, paymentId: payment.id, variantId }
}

/** A payment as MercadoPago would report it, registered in the fake MercadoPago. */
function mpPayment(overrides: Partial<FakeMpPayment> & { external_reference: string }): FakeMpPayment {
  const payment: FakeMpPayment = {
    id: nextMpId++,
    status: 'approved',
    status_detail: 'accredited',
    transaction_amount: 100,
    transaction_amount_refunded: 0,
    currency_id: 'ARS',
    collector_id: SELLER_A,
    date_approved: new Date().toISOString(),
    ...overrides,
  }
  mpPayments.set(String(payment.id), payment)
  return payment
}

function applyAsStoreA(payment: FakeMpPayment) {
  return applyMpPaymentToOrderService({ storeId: storeA.id, mpSellerUserId: String(SELLER_A), mpPayment: toMpPaymentData(payment) })
}

async function orderState(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: { orderBy: { createdAt: 'asc' } }, refunds: true, events: true },
  })
  return order
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'mp-block1', supabaseId: 'mp-block1' } })
  const makeStore = async (subdomain: string, seller: number) => {
    const store = await prisma.store.create({ data: { name: subdomain, subdomain, ownerId: owner.id } })
    const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
    const connection = await prisma.storeMercadoPagoConnection.create({
      data: { storeId: store.id, status: 'CONNECTED', mpSellerUserId: String(seller), accessTokenEncrypted: encryptToken(`token-${seller}`) },
    })
    return { store: { id: store.id, branchId: branch.id }, connection }
  }
  const a = await makeStore('mp-block1-a', SELLER_A)
  const b = await makeStore('mp-block1-b', SELLER_B)
  storeA = a.store
  storeB = b.store
  connectionA = a.connection
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  mpPayments.clear()
  mpFailure = null
})

describe('applyMpPaymentToOrderService — whose payment it is (C2.2)', () => {
  it("a payment collected by another account never pays this store's order", async () => {
    const { orderId } = await pendingOrder(storeA)
    const outcome = await applyAsStoreA(mpPayment({ external_reference: orderId, collector_id: SELLER_B }))

    expect(outcome.kind).toBe('foreign')
    expect((await orderState(orderId)).paymentStatus).toBe('UNPAID')
  })

  it("store B's real payment carrying store A's order id finds nothing in store B", async () => {
    const { orderId } = await pendingOrder(storeA)
    const payment = mpPayment({ external_reference: orderId, collector_id: SELLER_B, transaction_amount: 1 })
    const outcome = await applyMpPaymentToOrderService({
      storeId: storeB.id,
      mpSellerUserId: String(SELLER_B),
      mpPayment: toMpPaymentData(payment),
    })

    expect(outcome.kind).toBe('not_found')
    expect((await orderState(orderId)).paymentStatus).toBe('UNPAID')
  })

  it("a payment id already recorded on store A's order is not applied as store B", async () => {
    const { orderId } = await pendingOrder(storeA)
    const payment = mpPayment({ external_reference: orderId })
    await applyAsStoreA(payment)

    const outcome = await applyMpPaymentToOrderService({
      storeId: storeB.id,
      mpSellerUserId: String(SELLER_B),
      mpPayment: toMpPaymentData({ ...payment, collector_id: SELLER_B, status: 'refunded' }),
    })
    expect(outcome.kind).toBe('foreign')
    expect((await orderState(orderId)).refunds).toHaveLength(0)
  })

  it('POS QR payments are left to the POS', async () => {
    const outcome = await applyAsStoreA(mpPayment({ external_reference: `pos:${storeA.id}:abc` }))
    expect(outcome.kind).toBe('pos')
  })

  it('once the POS recorded the sale, a refund of its QR payment from the MercadoPago panel is recorded', async () => {
    const reference = `pos:${storeA.id}:sold`
    const qr = mpPayment({ external_reference: reference })
    const order = await prisma.order.create({
      data: {
        storeId: storeA.id,
        branchId: storeA.branchId,
        channel: 'POS',
        saleNumber: saleNumber++,
        subtotal: 100,
        total: 100,
        paidTotal: 100,
        paymentStatus: 'PAID',
      },
    })
    await prisma.orderPayment.create({
      data: {
        orderId: order.id,
        method: 'MERCADOPAGO',
        provider: 'MERCADOPAGO',
        status: 'CAPTURED',
        amount: 100,
        mpPaymentId: String(qr.id),
        mpExternalReference: reference,
        paidAt: new Date(),
      },
    })

    const outcome = await applyAsStoreA({ ...qr, status: 'refunded', transaction_amount_refunded: 100 })

    expect(outcome.kind).toBe('applied')
    expect((await orderState(order.id)).refunds.map((r) => r.amount.toNumber())).toEqual([100])
  })
})

describe('applyMpPaymentToOrderService — attempts and concurrency (A4)', () => {
  it('rejected, then approved: keeps the approved id, and a late rejected notice does not undo it', async () => {
    const { orderId } = await pendingOrder(storeA)
    const rejected = mpPayment({ external_reference: orderId, status: 'rejected', status_detail: 'cc_rejected_other_reason' })
    const approved = mpPayment({ external_reference: orderId })

    await applyAsStoreA(rejected)
    expect((await orderState(orderId)).payments[0].status).toBe('FAILED')

    await applyAsStoreA(approved)
    await applyAsStoreA(rejected)

    const order = await orderState(orderId)
    expect(order.payments).toHaveLength(1)
    expect(order.payments[0].status).toBe('CAPTURED')
    expect(order.payments[0].mpPaymentId).toBe(String(approved.id))
    expect(order.paymentStatus).toBe('PAID')
  })

  it('two notifications of the same approved payment at once: stock is deducted once', async () => {
    const { orderId, variantId } = await pendingOrder(storeA, 100, { withStock: true })
    const approved = mpPayment({ external_reference: orderId })

    await Promise.all([applyAsStoreA(approved), applyAsStoreA(approved)])

    const inventory = await prisma.variantInventory.findFirstOrThrow({ where: { variantId: variantId! } })
    expect(inventory.quantity).toBe(8)
    const order = await orderState(orderId)
    expect(order.events.filter((e) => e.type === 'PAYMENT_UPDATED')).toHaveLength(1)
    const reservation = await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId } })
    expect(reservation.status).toBe('CONSUMED')
  })
})

describe('applyMpPaymentToOrderService — amount, currency, duplicates (decisions 2-3)', () => {
  it('records what MercadoPago charged and notes the difference once', async () => {
    const { orderId } = await pendingOrder(storeA, 100)
    const short = mpPayment({ external_reference: orderId, transaction_amount: 60 })

    await applyAsStoreA(short)
    await applyAsStoreA(short)

    const order = await orderState(orderId)
    expect(order.payments[0].status).toBe('CAPTURED')
    expect(order.payments[0].amount.toNumber()).toBe(60)
    expect(order.paymentStatus).toBe('PARTIALLY_PAID')
    const issues = getMpPaymentIssues(order.events)
    expect(issues).toEqual([{ code: 'AMOUNT_MISMATCH', mpPaymentId: String(short.id), expected: 100, received: 60, currency: 'ARS' }])
  })

  it('another currency is not recorded, only noted', async () => {
    const { orderId } = await pendingOrder(storeA, 100)
    await applyAsStoreA(mpPayment({ external_reference: orderId, currency_id: 'USD' }))

    const order = await orderState(orderId)
    expect(order.payments[0].status).toBe('PENDING')
    expect(order.paymentStatus).toBe('UNPAID')
    expect(getMpPaymentIssues(order.events).map((i) => i.code)).toEqual(['CURRENCY_MISMATCH'])
  })

  it('a second approved payment is recorded too, with a note to refund one', async () => {
    const { orderId } = await pendingOrder(storeA, 100)
    const first = mpPayment({ external_reference: orderId })
    const second = mpPayment({ external_reference: orderId })

    await applyAsStoreA(first)
    await applyAsStoreA(second)
    await applyAsStoreA(second)

    const order = await orderState(orderId)
    expect(order.payments.map((p) => [p.mpPaymentId, p.status])).toEqual([
      [String(first.id), 'CAPTURED'],
      [String(second.id), 'CAPTURED'],
    ])
    expect(getMpPaymentIssues(order.events).map((i) => i.code)).toEqual(['DUPLICATE_PAYMENT'])
  })

  // A4: a USD 100 second payment used to be added to paidTotal as if it were ARS 100
  it('a second approved payment in another currency is not recorded, only noted once', async () => {
    const { orderId } = await pendingOrder(storeA, 100)
    const first = mpPayment({ external_reference: orderId })
    const second = mpPayment({ external_reference: orderId, currency_id: 'USD' })

    await applyAsStoreA(first)
    const outcome = await applyAsStoreA(second)
    await applyAsStoreA(second)

    expect(outcome.kind).toBe('unchanged')
    const order = await orderState(orderId)
    expect(order.payments.map((p) => p.mpPaymentId)).toEqual([String(first.id)])
    expect(order.paidTotal.toNumber()).toBe(100)
    expect(getMpPaymentIssues(order.events)).toEqual([
      { code: 'CURRENCY_MISMATCH', mpPaymentId: String(second.id), received: 100, currency: 'USD' },
    ])
  })
})

describe('applyMpPaymentToOrderService — refunds (M19)', () => {
  async function paidOrder(total = 100) {
    const { orderId } = await pendingOrder(storeA, total)
    const payment = mpPayment({ external_reference: orderId, transaction_amount: total })
    await applyAsStoreA(payment)
    return { orderId, payment }
  }

  it('a partial refund from the MercadoPago panel is recorded, and the rest when it is refunded in full', async () => {
    const { orderId, payment } = await paidOrder()

    await applyAsStoreA({ ...payment, transaction_amount_refunded: 30, status_detail: 'partially_refunded' })
    await applyAsStoreA({ ...payment, transaction_amount_refunded: 30, status_detail: 'partially_refunded' })
    expect((await orderState(orderId)).refunds.map((r) => r.amount.toNumber())).toEqual([30])

    await applyAsStoreA({ ...payment, status: 'refunded', transaction_amount_refunded: 100 })
    const refunds = (await orderState(orderId)).refunds.map((r) => r.amount.toNumber()).sort((a, b) => a - b)
    expect(refunds).toEqual([30, 70])
  })

  it('a failed refund attempt before does not hide the real one', async () => {
    const { orderId, payment } = await paidOrder()
    const row = (await orderState(orderId)).payments[0]
    await prisma.orderRefund.create({
      data: { orderId, orderPaymentId: row.id, amount: 100, status: 'FAILED', metadata: { source: 'mp_api_refund' } },
    })

    await applyAsStoreA({ ...payment, status: 'refunded', transaction_amount_refunded: 100 })

    const succeeded = (await orderState(orderId)).refunds.filter((r) => r.status === 'SUCCEEDED')
    expect(succeeded.map((r) => r.amount.toNumber())).toEqual([100])
  })

  it('what was already refunded from Lanzate is not counted again', async () => {
    const { orderId, payment } = await paidOrder()
    const row = (await orderState(orderId)).payments[0]
    await prisma.orderRefund.create({
      data: { orderId, orderPaymentId: row.id, amount: 40, status: 'SUCCEEDED', metadata: { source: 'mp_api_refund' } },
    })

    await applyAsStoreA({ ...payment, transaction_amount_refunded: 40, status_detail: 'partially_refunded' })

    expect((await orderState(orderId)).refunds).toHaveLength(1)
  })
})

describe('handleMpOrderPaymentWebhookService — retries (C3)', () => {
  it('a transient failure asks for a retry; the resent body is processed; then it is a duplicate', async () => {
    const { orderId } = await pendingOrder(storeA)
    const approved = mpPayment({ external_reference: orderId })
    const body = { type: 'payment', action: 'payment.updated', data: { id: String(approved.id) }, user_id: SELLER_A }
    const hash = `block1-${approved.id}`

    mpFailure = { status: 503, message: 'Service unavailable' }
    expect(await handleMpOrderPaymentWebhookService(hash, body, connectionA)).toEqual({ status: 'retry' })
    const event = await prisma.orderPaymentWebhookEvent.findUniqueOrThrow({ where: { payloadHash: hash } })
    expect(event.processedAt).toBeNull()
    expect(event.processingError).toContain('unavailable')
    expect((await orderState(orderId)).paymentStatus).toBe('UNPAID')

    mpFailure = null
    expect(await handleMpOrderPaymentWebhookService(hash, body, connectionA)).toEqual({ status: 'done' })
    expect((await orderState(orderId)).paymentStatus).toBe('PAID')

    expect(await handleMpOrderPaymentWebhookService(hash, body, connectionA)).toEqual({ status: 'done', duplicate: true })
  })

  it('MercadoPago saying the payment does not exist is final, not retried', async () => {
    const body = { type: 'payment', data: { id: '999999999' }, user_id: SELLER_A }
    const hash = 'block1-missing-payment'

    expect(await handleMpOrderPaymentWebhookService(hash, body, connectionA)).toEqual({ status: 'done' })
    const event = await prisma.orderPaymentWebhookEvent.findUniqueOrThrow({ where: { payloadHash: hash } })
    expect(event.processedAt).not.toBeNull()
  })

  it("a payment matching none of the store's orders goes on to the billing path", async () => {
    const stray = mpPayment({ external_reference: 'not-an-order' })
    const body = { type: 'payment', data: { id: String(stray.id) }, user_id: SELLER_A }
    expect(await handleMpOrderPaymentWebhookService(`block1-stray-${stray.id}`, body, connectionA)).toEqual({ status: 'not_an_order' })
  })
})

describe('webhook route', () => {
  const secretVar = ['MP', 'WEBHOOK', 'SECRET'].join('_')

  function notification(body: object, headers: Record<string, string> = {}, query = '') {
    return new Request(`http://localhost:3000/api/mercadopago${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
  }

  it('routes by the user_id MercadoPago sends in the body', async () => {
    const { orderId } = await pendingOrder(storeA)
    const approved = mpPayment({ external_reference: orderId })
    const { POST } = await import('@/app/api/mercadopago/route')

    const response = await POST(notification({ type: 'payment', action: 'payment.created', data: { id: String(approved.id) }, user_id: SELLER_A }))

    expect(response.status).toBe(200)
    expect((await orderState(orderId)).paymentStatus).toBe('PAID')
  })

  it('checks the signature when the secret is set', async () => {
    const { orderId } = await pendingOrder(storeA)
    const approved = mpPayment({ external_reference: orderId })
    const { POST } = await import('@/app/api/mercadopago/route')
    const body = { type: 'payment', data: { id: String(approved.id) }, user_id: SELLER_A }
    const ts = '1704908010'
    const v1 = createHmac('sha256', 'route-secret').update(`id:${approved.id};request-id:req-9;ts:${ts};`).digest('hex')

    process.env[secretVar] = 'route-secret'
    try {
      const bad = await POST(notification(body, { 'x-signature': `ts=${ts},v1=${'0'.repeat(64)}`, 'x-request-id': 'req-9' }))
      expect(bad.status).toBe(401)
      expect((await orderState(orderId)).paymentStatus).toBe('UNPAID')

      const good = await POST(
        notification(body, { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'req-9' }, `?data.id=${approved.id}&type=payment`),
      )
      expect(good.status).toBe(200)
      expect((await orderState(orderId)).paymentStatus).toBe('PAID')
    } finally {
      delete process.env[secretVar]
    }
  })

  it('without the secret outside dev/test it answers 503, so MercadoPago retries', async () => {
    const { POST } = await import('@/app/api/mercadopago/route')
    const env = process.env as Record<string, string | undefined>
    const original = env.NODE_ENV
    env.NODE_ENV = 'production'
    try {
      const response = await POST(notification({ type: 'payment', data: { id: '1' }, user_id: SELLER_A }))
      expect(response.status).toBe(503)
    } finally {
      env.NODE_ENV = original
    }
  })
})

describe('reconcilePendingMpPaymentsService (C3)', () => {
  it('pays a pending order MercadoPago already approved, and leaves the rest as they are', async () => {
    const paid = await pendingOrder(storeA)
    const unpaid = await pendingOrder(storeA)
    mpPayment({ external_reference: paid.orderId })

    const result = await reconcilePendingMpPaymentsService(new Date(Date.now() + 11 * 60 * 1000))

    expect(result.failed).toBe(0)
    expect(result.paid).toBeGreaterThanOrEqual(1)
    expect((await orderState(paid.orderId)).paymentStatus).toBe('PAID')
    expect((await orderState(unpaid.orderId)).paymentStatus).toBe('UNPAID')
  })

  it('a MercadoPago outage counts as failed without stopping the run', async () => {
    await pendingOrder(storeA)
    mpFailure = { status: 500, message: 'boom' }

    const result = await reconcilePendingMpPaymentsService(new Date(Date.now() + 11 * 60 * 1000))

    expect(result.failed).toBeGreaterThanOrEqual(1)
  })
})
