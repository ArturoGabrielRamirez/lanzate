/**
 * A payment changed to Mercado Pago can be changed back (sales-bajo-mp-payment-change.md)
 *
 * Database test (run with `bun run test:db`, never against the .env database):
 * - changing a payment to Mercado Pago marks it "via Mercado Pago", without a
 *   payment number;
 * - a Mercado Pago payment typed in by hand can be changed again and voided,
 *   like a transfer;
 * - a real one (payment number or MP charge reference) can't be changed
 *   (PAYMENT_NOT_CHANGEABLE) nor voided (PAYMENT_NOT_VOIDABLE);
 * - on cancelling, a hand-typed Mercado Pago payment counts as money given
 *   back by hand; a real one doesn't (it goes back through the MP API).
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderLocalRefundableAmountData } from '@/features/sales/data/get-order-local-refundable-amount.data'
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service'
import type { PosOrderInput } from '@/features/sales/types'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'mp-payment-change-owner@example.com'

let ownerId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** An open sale with a $300 cash seña on a $1000 total. */
function reservedSale(): PosOrderInput {
  return {
    storeId,
    branchId,
    checkoutMode: 'RESERVED',
    items: [{ variantId, productId, quantity: 1, price: 1000 }],
    payments: [{ method: 'CASH', amount: 300 }],
  }
}

async function capturedPayment(orderId: string) {
  return prisma.orderPayment.findFirstOrThrow({ where: { orderId, status: 'CAPTURED', order: { storeId } } })
}

/** The seña changed to a hand-typed Mercado Pago payment, the real way. */
async function saleWithManualMp() {
  const order = await createPosOrderService(ownerId, reservedSale())
  const cash = await capturedPayment(order.orderId)
  await changeOrderPaymentMethodService(ownerId, storeId, { orderId: order.orderId, paymentId: cash.id, newMethod: 'MERCADOPAGO' })
  return { orderId: order.orderId, payment: await capturedPayment(order.orderId) }
}

/** The same, then given what a payment verified against Mercado Pago has. */
async function saleWithRealMp(fields: { mpPaymentId?: string; mpExternalReference?: string }) {
  const { orderId, payment } = await saleWithManualMp()
  await prisma.orderPayment.updateMany({ where: { id: payment.id, order: { storeId } }, data: { ...fields, mpStatus: 'approved' } })
  return { orderId, payment: await capturedPayment(orderId) }
}

async function rejectionOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    return (error as Error).message
  }
  throw new Error('Expected a rejection')
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'mp-payment-change-owner', supabaseId: 'mp-payment-change-owner' } })
  const store = await prisma.store.create({ data: { name: 'Cambio MP', subdomain: 'mp-payment-change-test', ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: branch.id, method: 'CASH' },
      { branchId: branch.id, method: 'CARD' },
      { branchId: branch.id, method: 'MERCADOPAGO' },
    ],
  })
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-mp-change', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'MP-CHANGE-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  ownerId = owner.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, multiplePaymentsEnabled: true, reservationsEnabled: true },
    update: { multiplePaymentsEnabled: true, fiadoEnabled: false, payLaterEnabled: true, reservationsEnabled: true },
  })
})

describe('changing to Mercado Pago', () => {
  it('marks the new payment "via Mercado Pago", without a payment number', async () => {
    const { payment } = await saleWithManualMp()

    expect(payment.method).toBe('MERCADOPAGO')
    expect(payment.provider).toBe('MERCADOPAGO')
    expect(payment.mpPaymentId).toBeNull()
    expect(payment.amount.toNumber()).toBe(300)
  })
})

describe('a hand-typed Mercado Pago payment', () => {
  it('can be changed back, with its event', async () => {
    const { orderId, payment } = await saleWithManualMp()

    await changeOrderPaymentMethodService(ownerId, storeId, { orderId, paymentId: payment.id, newMethod: 'CASH' })

    const now = await capturedPayment(orderId)
    expect(now.method).toBe('CASH')
    expect(now.provider).toBeNull()
    expect(now.amount.toNumber()).toBe(300)
    const event = await prisma.orderEvent.findFirstOrThrow({
      where: { orderId, type: 'PAYMENT_METHOD_CHANGED', order: { storeId } },
      orderBy: { createdAt: 'desc' },
    })
    expect((event.from as { method: string }).method).toBe('MERCADOPAGO')
    expect((event.to as { method: string }).method).toBe('CASH')
  })

  it('can be voided on an open order', async () => {
    const { orderId, payment } = await saleWithManualMp()

    const result = await voidOrderPaymentService(ownerId, storeId, { orderId, paymentId: payment.id })

    expect(result.paymentStatus).toBe('UNPAID')
    const row = await prisma.orderPayment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(row.status).toBe('CANCELLED')
  })

  it('counts as money given back by hand on cancelling', async () => {
    const { orderId } = await saleWithManualMp()

    const local = await getOrderLocalRefundableAmountData(prisma, orderId)

    expect(local.toNumber()).toBe(300)
  })
})

describe('a real Mercado Pago payment', () => {
  it('with a payment number: its method can\'t be changed', async () => {
    const { orderId, payment } = await saleWithRealMp({ mpPaymentId: `mp-change-${Date.now()}` })

    const message = await rejectionOf(changeOrderPaymentMethodService(ownerId, storeId, { orderId, paymentId: payment.id, newMethod: 'CASH' }))

    expect(message).toBe(ORDER_ERROR_MESSAGES.PAYMENT_NOT_CHANGEABLE)
    expect((await capturedPayment(orderId)).id).toBe(payment.id)
  })

  it('tied to a charge reference only: its method can\'t be changed either', async () => {
    const { orderId, payment } = await saleWithRealMp({ mpExternalReference: `mp-change-ref-${Date.now()}` })

    const message = await rejectionOf(changeOrderPaymentMethodService(ownerId, storeId, { orderId, paymentId: payment.id, newMethod: 'CASH' }))

    expect(message).toBe(ORDER_ERROR_MESSAGES.PAYMENT_NOT_CHANGEABLE)
  })

  it('can\'t be voided', async () => {
    const { orderId, payment } = await saleWithRealMp({ mpPaymentId: `mp-void-${Date.now()}` })

    const message = await rejectionOf(voidOrderPaymentService(ownerId, storeId, { orderId, paymentId: payment.id }))

    expect(message).toBe(ORDER_ERROR_MESSAGES.PAYMENT_NOT_VOIDABLE)
    expect((await capturedPayment(orderId)).status).toBe('CAPTURED')
  })

  it('does not count as money given back by hand (it goes back through the MP API)', async () => {
    const { orderId } = await saleWithRealMp({ mpPaymentId: `mp-local-${Date.now()}` })

    const local = await getOrderLocalRefundableAmountData(prisma, orderId)

    expect(local.toNumber()).toBe(0)
  })
})
