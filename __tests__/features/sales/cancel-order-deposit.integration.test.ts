/**
 * Deciding what happens to money charged in person when cancelling — Integration
 * Tests (sales-deposit-on-cancel.md, audit bajo "seña al cancelar")
 *
 * Cancelling a sale with a seña or a partial payment in cash, transfer or card
 * used to say nothing about that money: it stayed captured, and giving it back
 * was a separate "Reembolsar" step easy to forget. Now the cancel flow decides
 * what happens to it in the same transaction as the cancellation — give it
 * back, or note that the store keeps it, with a reason.
 *
 * Against the real dev DB, with real POS sales.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderLocalRefundableAmountData } from '@/features/sales/data/get-order-local-refundable-amount.data'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'cancel-deposit-test@example.com'
const CASHIER_EMAIL = 'cancel-deposit-cashier@example.com'

let ownerId: string
let cashierId: string
let storeId: string
let branchId: string
let remera: { productId: string; variantId: string }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderRefund.deleteMany({ where: { order: { store: { owner: { email: OWNER_EMAIL } } } } })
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
    checkoutMode: 'RESERVED',
    payments: [{ method: 'CASH', amount: 200 }],
    ...overrides,
  }
}

async function setCashier(permissions: { can_update_orders?: boolean; can_process_refunds?: boolean }) {
  await prisma.storeEmployee.update({
    where: { storeId_userId: { storeId, userId: cashierId } },
    data: { can_update_orders: false, can_process_refunds: false, ...permissions },
  })
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cancel-deposit-owner', supabaseId: 'cancel-deposit-owner' } })
  const cashier = await prisma.user.create({ data: { email: CASHIER_EMAIL, username: 'cancel-deposit-cashier', supabaseId: 'cancel-deposit-cashier' } })
  const store = await prisma.store.create({ data: { name: 'Cancel Deposit', subdomain: 'cancel-deposit-test', ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }, { branchId: branch.id, method: 'MERCADOPAGO' }] })
  await prisma.storeEmployee.create({ data: { storeId: store.id, userId: cashier.id, role: 'EMPLOYEE' } })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-cancel-deposit', storeId: store.id, trackInventory: false },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'CD-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  ownerId = owner.id
  cashierId = cashier.id
  storeId = store.id
  branchId = branch.id
  remera = { productId: product.id, variantId: variant.id }
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await setCashier({ can_update_orders: true, can_process_refunds: true })
})

describe('no money charged in person', () => {
  it('cancels without asking for a decision', async () => {
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))

    const cancelled = await cancelOrderService({ orderId: order.orderId, cancelledByUserId: ownerId, stockReturnMode: 'NONE' })

    expect(cancelled.lifecycleStatus).toBe('CANCELLED')
    expect(await prisma.orderRefund.count({ where: { orderId: order.orderId } })).toBe(0)
  })
})

describe('deciding what happens to the seña', () => {
  it('REFUND: gives it back in the same transaction, and notes it', async () => {
    const order = await createPosOrderService(ownerId, sale())

    await cancelOrderService({
      orderId: order.orderId,
      cancelledByUserId: ownerId,
      stockReturnMode: 'NONE',
      depositDecision: { choice: 'REFUND' },
    })

    const refund = await prisma.orderRefund.findFirstOrThrow({ where: { orderId: order.orderId } })
    expect(refund.amount.toNumber()).toBe(200)
    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: order.orderId, type: 'CANCELLED' } })
    expect(event.metadata).toMatchObject({ depositRefunded: { amount: 200, refundId: refund.id } })
  })

  it('KEEP: no refund, the reason is recorded on the cancellation', async () => {
    const order = await createPosOrderService(ownerId, sale())

    await cancelOrderService({
      orderId: order.orderId,
      cancelledByUserId: ownerId,
      stockReturnMode: 'NONE',
      depositDecision: { choice: 'KEEP', reason: 'Cliente no se presentó' },
    })

    expect(await prisma.orderRefund.count({ where: { orderId: order.orderId } })).toBe(0)
    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: order.orderId, type: 'CANCELLED' } })
    expect(event.metadata).toMatchObject({ depositKept: { amount: 200, reason: 'Cliente no se presentó' } })
  })

  it('refuses to cancel without a decision when there is money to decide on', async () => {
    const order = await createPosOrderService(ownerId, sale())

    const error = await rejectionOf(cancelOrderService({ orderId: order.orderId, cancelledByUserId: ownerId, stockReturnMode: 'NONE' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.DEPOSIT_DECISION_REQUIRED)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })).lifecycleStatus).toBe('OPEN')
  })
})

describe('the local-amount cap (M20: a manual refund is never tied to a method)', () => {
  it('never offers more than what the order still owes overall', async () => {
    const order = await createPosOrderService(ownerId, sale())
    // A captured MercadoPago payment, inserted directly (no need to go through MP
    // verification here — only the aggregate query matters for this data function)
    await prisma.orderPayment.create({
      data: { orderId: order.orderId, method: 'MERCADOPAGO', status: 'CAPTURED', amount: new Prisma.Decimal(800), mpPaymentId: `mp-${crypto.randomUUID()}` },
    })
    // A prior refund not tied to any payment (a manual one, M20) already took $950 back
    await prisma.orderRefund.create({ data: { orderId: order.orderId, amount: new Prisma.Decimal(950), currency: 'ARS', status: 'SUCCEEDED', processedAt: new Date() } })
    await prisma.order.update({ where: { id: order.orderId }, data: { paidTotal: new Prisma.Decimal(1000), paymentStatus: 'PARTIALLY_REFUNDED' } })

    const localAmount = await getOrderLocalRefundableAmountData(prisma, order.orderId)

    // $200 was charged in cash, but only $50 of the order is left to give back at all
    expect(localAmount.toNumber()).toBe(50)
  })
})

describe('deciding needs can_process_refunds too, not just can_update_orders', () => {
  it('a cashier without it cannot resolve the permission check for a seña order', async () => {
    const order = await createPosOrderService(ownerId, sale())
    await setCashier({ can_update_orders: true, can_process_refunds: false })

    const error = await rejectionOf(requireStoreAccessForAction(storeId, cashierId, 'can_process_refunds'))

    expect(error).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })).lifecycleStatus).toBe('OPEN')
  })

  it('the same cashier cancels a sale with no local money fine', async () => {
    await setCashier({ can_update_orders: true, can_process_refunds: false })
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))

    await requireStoreAccessForAction(storeId, cashierId, 'can_update_orders')
    const cancelled = await cancelOrderService({ orderId: order.orderId, cancelledByUserId: cashierId, stockReturnMode: 'NONE' })

    expect(cancelled.lifecycleStatus).toBe('CANCELLED')
  })
})
