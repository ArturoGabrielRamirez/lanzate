/**
 * MercadoPago order-payment webhook — refund/chargeback handling (docs/store-delete.md #50)
 *
 * Before this fix, 'refunded'/'charged_back' fell into the same bucket as
 * 'rejected' (mapMpStatusToOrderPaymentStatus defaulted them to FAILED), and
 * Order.paymentStatus was never recalculated for that transition. These tests
 * verify the fix: a reversal reported by MercadoPago on a captured payment is
 * recorded as an OrderRefund (same mechanism as the in-app "Reembolsar"
 * button), Order.paymentStatus is recalculated correctly, and OrderPayment.status
 * is left as CAPTURED (changing it would drop the payment out of
 * recalculateOrderPaymentStatus's "total ever paid" sum).
 */

import { Prisma } from '@prisma/client'
import { describe, it, expect, beforeAll, afterAll } from 'bun:test'

import type { MPPaymentData } from '@/features/billing/types/billing'
import { mapMpStatusToOrderPaymentStatus } from '@/features/billing/utils/mapMpStatusToOrderPaymentStatus'
import { applyMpPaymentToOrderService } from '@/features/sales/services/apply-mp-payment-to-order.service'
import { prisma } from '@/lib/prisma'

let currentMockPayment: MPPaymentData

const SELLER_ID = 'seller-webhook-refund'

/** What the webhook does once it has fetched the payment from MercadoPago (block 1). */
function applyCurrentPayment(eventId?: string) {
  return applyMpPaymentToOrderService({ storeId: testStoreId, mpSellerUserId: SELLER_ID, mpPayment: currentMockPayment, eventId })
}

const testUserEmail = 'order-payment-webhook-refund-test@example.com'
const testStoreSubdomain = 'order-payment-webhook-refund-test-store'

let testUserId: string
let testStoreId: string
let testBranchId: string

async function cleanup() {
  await prisma.orderPaymentWebhookEvent.deleteMany({
    where: { orderPayment: { order: { store: { subdomain: testStoreSubdomain } } } },
  })
  await prisma.orderRefund.deleteMany({ where: { order: { store: { subdomain: testStoreSubdomain } } } })
  await prisma.orderEvent.deleteMany({ where: { order: { store: { subdomain: testStoreSubdomain } } } })
  await prisma.orderPayment.deleteMany({ where: { order: { store: { subdomain: testStoreSubdomain } } } })
  await prisma.order.deleteMany({ where: { store: { subdomain: testStoreSubdomain } } })
  await prisma.branch.deleteMany({ where: { store: { subdomain: testStoreSubdomain } } })
  await prisma.store.deleteMany({ where: { subdomain: testStoreSubdomain } })
  await prisma.user.deleteMany({ where: { email: testUserEmail } })
}

beforeAll(async () => {
  await cleanup()

  const user = await prisma.user.create({
    data: { email: testUserEmail, username: 'webhookrefundtest', supabaseId: 'webhook-refund-test-id' },
  })
  testUserId = user.id

  const store = await prisma.store.create({
    data: { name: 'Webhook Refund Test Store', subdomain: testStoreSubdomain, ownerId: user.id },
  })
  testStoreId = store.id

  const branch = await prisma.branch.create({
    data: { name: 'Main Branch', storeId: store.id, isMain: true },
  })
  testBranchId = branch.id
})

afterAll(cleanup)

async function createPaidOrderWithPayment(saleNumber: number, mpPaymentId: string, amount = 100) {
  const order = await prisma.order.create({
    data: {
      storeId: testStoreId,
      branchId: testBranchId,
      channel: 'STOREFRONT',
      saleNumber,
      userId: testUserId,
      subtotal: new Prisma.Decimal(amount),
      total: new Prisma.Decimal(amount),
      paidTotal: new Prisma.Decimal(amount),
      paymentStatus: 'PAID',
      lifecycleStatus: 'OPEN',
    },
  })

  const payment = await prisma.orderPayment.create({
    data: {
      orderId: order.id,
      method: 'MERCADOPAGO',
      provider: 'MERCADOPAGO',
      status: 'CAPTURED',
      amount: new Prisma.Decimal(amount),
      mpPaymentId,
      mpStatus: 'approved',
      paidAt: new Date(),
    },
  })

  return { order, payment }
}

async function createWebhookEvent(payloadHash: string) {
  return prisma.orderPaymentWebhookEvent.create({
    data: {
      provider: 'MERCADOPAGO',
      payload: {},
      payloadHash,
    },
  })
}

describe('mapMpStatusToOrderPaymentStatus — refund/chargeback', () => {
  it('throws instead of silently mapping refunded/charged_back to FAILED', () => {
    expect(() => mapMpStatusToOrderPaymentStatus('refunded')).toThrow()
    expect(() => mapMpStatusToOrderPaymentStatus('charged_back')).toThrow()
  })

  it('still maps the real transaction states correctly', () => {
    expect(mapMpStatusToOrderPaymentStatus('approved')).toBe('CAPTURED')
    expect(mapMpStatusToOrderPaymentStatus('rejected')).toBe('FAILED')
  })
})

describe('applyMpPaymentToOrderService — refund/chargeback', () => {
  it('records a full refund as an OrderRefund and recalculates Order.paymentStatus, without touching OrderPayment.status', async () => {
    const mpPaymentId = 'wh-refund-test-001'
    const { order, payment } = await createPaidOrderWithPayment(9001, mpPaymentId)
    const event = await createWebhookEvent('hash-refund-001')

    currentMockPayment = {
      id: mpPaymentId,
      status: 'refunded',
      status_detail: 'refunded_by_seller',
      transaction_amount: 100,
      currency_id: 'ARS',
    }

    await applyCurrentPayment(event.id)

    const updatedPayment = await prisma.orderPayment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(updatedPayment.status).toBe('CAPTURED')
    expect(updatedPayment.mpStatus).toBe('refunded')

    const refunds = await prisma.orderRefund.findMany({ where: { orderPaymentId: payment.id } })
    expect(refunds).toHaveLength(1)
    expect(refunds[0].status).toBe('SUCCEEDED')
    expect(Number(refunds[0].amount)).toBe(100)

    const updatedOrder = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(updatedOrder.paymentStatus).toBe('REFUNDED')

    const refundEvent = await prisma.orderEvent.findFirst({ where: { orderId: order.id, type: 'REFUNDED' } })
    expect(refundEvent).not.toBeNull()

    const processedEvent = await prisma.orderPaymentWebhookEvent.findUniqueOrThrow({ where: { id: event.id } })
    expect(processedEvent.processedAt).not.toBeNull()
  })

  it('is idempotent — a retried webhook for an already-refunded payment does not double-count', async () => {
    const mpPaymentId = 'wh-refund-test-002'
    const { order, payment } = await createPaidOrderWithPayment(9002, mpPaymentId)

    currentMockPayment = {
      id: mpPaymentId,
      status: 'refunded',
      status_detail: 'refunded_by_seller',
      transaction_amount: 100,
      currency_id: 'ARS',
    }

    const firstEvent = await createWebhookEvent('hash-refund-002-a')
    await applyCurrentPayment(firstEvent.id)

    const secondEvent = await createWebhookEvent('hash-refund-002-b')
    await applyCurrentPayment(secondEvent.id)

    const refunds = await prisma.orderRefund.findMany({ where: { orderPaymentId: payment.id } })
    expect(refunds).toHaveLength(1)

    const updatedOrder = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(updatedOrder.paymentStatus).toBe('REFUNDED')
  })

  it('records a chargeback the same way as a refund, with a distinguishing reason', async () => {
    const mpPaymentId = 'wh-refund-test-003'
    const { payment } = await createPaidOrderWithPayment(9003, mpPaymentId)
    const event = await createWebhookEvent('hash-refund-003')

    currentMockPayment = {
      id: mpPaymentId,
      status: 'charged_back',
      status_detail: 'chargeback',
      transaction_amount: 100,
      currency_id: 'ARS',
    }

    await applyCurrentPayment(event.id)

    const refunds = await prisma.orderRefund.findMany({ where: { orderPaymentId: payment.id } })
    expect(refunds).toHaveLength(1)
    expect(refunds[0].reason).toContain('chargeback')
  })

  it('does nothing when MercadoPago reports a reversal for a payment that was never captured', async () => {
    const mpPaymentId = 'wh-refund-test-004'
    const { payment } = await createPaidOrderWithPayment(9004, mpPaymentId)

    await prisma.orderPayment.update({ where: { id: payment.id }, data: { status: 'PENDING' } })

    const event = await createWebhookEvent('hash-refund-004')

    currentMockPayment = {
      id: mpPaymentId,
      status: 'refunded',
      status_detail: 'refunded_by_seller',
      transaction_amount: 100,
      currency_id: 'ARS',
    }

    await applyCurrentPayment(event.id)

    const refunds = await prisma.orderRefund.findMany({ where: { orderPaymentId: payment.id } })
    expect(refunds).toHaveLength(0)
  })
})
