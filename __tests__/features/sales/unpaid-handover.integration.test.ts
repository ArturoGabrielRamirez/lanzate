/**
 * Handing over an order that isn't charged — Integration Tests (sales-d7-unpaid-handover.md, audit D7)
 *
 * A "pay later" sale or a seña with a balance could be marked picked up or
 * delivered, and nothing stopped the goods from leaving uncharged; the stock
 * didn't move either until it was paid. Now "Envíos/retiros sin pago" decides:
 * off, it's rejected until charged; on, it needs a confirmation, is noted on
 * the order and deducts the stock then. Cancelling never puts back what was
 * already handed over.
 *
 * Against the real dev DB, with real POS sales.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service'
import type { PosOrderInput } from '@/features/sales/types'
import type { UpdateOrderFulfillmentActionInput } from '@/features/sales/types/order-management.types'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'unpaid-handover-test@example.com'
const ADDRESS = { street: 'Corrientes 1234', city: 'CABA', country: 'AR' }

let userId: string
let storeId: string
let branchId: string
let remera: { productId: string; variantId: string }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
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
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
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

async function setStock(quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: remera.variantId, branchId } },
    create: { variantId: remera.variantId, branchId, quantity },
    update: { quantity },
  })
}

const stock = async () =>
  (await prisma.variantInventory.findUniqueOrThrow({ where: { variantId_branchId: { variantId: remera.variantId, branchId } } })).quantity

async function setPayLater(payLaterEnabled: boolean) {
  await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { payLaterEnabled } })
}

/** A POS sale of `quantity` remeras ($100 each); "pay later" unless overridden. */
async function sell(quantity: number, overrides: Partial<PosOrderInput> = {}) {
  const sale = await createPosOrderService(userId, {
    storeId,
    branchId,
    items: [{ ...remera, quantity, price: 100 }],
    checkoutMode: 'UNPAID',
    payments: [],
    fulfillmentType: 'PICKUP',
    ...overrides,
  })
  const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId: sale.orderId } })
  return { orderId: sale.orderId, fulfillmentId: fulfillment.id }
}

function move(sale: { orderId: string; fulfillmentId: string }, step: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>) {
  return updateOrderFulfillmentService({ ...sale, ...step, actorUserId: userId })
}

const orderOf = (orderId: string) => prisma.order.findUniqueOrThrow({ where: { id: orderId } })
const fulfillmentOf = (fulfillmentId: string) => prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })

async function unpaidHandoverNotes(orderId: string) {
  const events = await prisma.orderEvent.findMany({ where: { orderId, type: 'NOTE_ADDED' } })
  return events
    .map((event) => event.metadata as Record<string, unknown> | null)
    .filter((metadata): metadata is Record<string, unknown> => !!metadata && metadata.unpaidHandover === true)
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'unpaid-handover', supabaseId: 'unpaid-handover' } })
  const store = await prisma.store.create({ data: { name: 'Unpaid Handover', subdomain: 'unpaid-handover-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true, supportsDelivery: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  await prisma.storeCheckoutSettings.create({ data: { storeId: store.id, payLaterEnabled: true } })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-unpaid-handover', storeId: store.id, trackInventory: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'UH-REMERA', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })

  userId = user.id
  storeId = store.id
  branchId = branch.id
  remera = { productId: product.id, variantId: variant.id }
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await setPayLater(true)
  await setStock(10)
  // Earlier tests' señas would keep holding stock
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
})

describe('"Envíos/retiros sin pago" off: nothing leaves until it is charged', () => {
  it('a "pay later" pickup is rejected with what is due, and nothing moves', async () => {
    const sale = await sell(2)
    await setPayLater(false)

    const error = await rejectionOf(move(sale, { pickupStatus: 'PICKED_UP', confirmUnpaidHandover: true }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_NOT_ALLOWED)
    expect((await fulfillmentOf(sale.fulfillmentId)).status).toBe('PENDING')
    expect(await stock()).toBe(10)
    expect(await unpaidHandoverNotes(sale.orderId)).toHaveLength(0)
  })

  it('a seña with a balance is rejected too', async () => {
    const sale = await sell(2, { checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 50 }] })
    await setPayLater(false)

    expect(await rejectionOf(move(sale, { pickupStatus: 'PICKED_UP' }))).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_NOT_ALLOWED)
  })

  it('a delivery is stopped when dispatching, not only when delivered', async () => {
    const sale = await sell(1, { fulfillmentType: 'DELIVERY', deliveryAddress: ADDRESS })
    await setPayLater(false)

    const error = await rejectionOf(move(sale, { deliveryStatus: 'IN_TRANSIT', carrier: 'Moto', trackingNumber: 'M-1' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_NOT_ALLOWED)
    expect((await fulfillmentOf(sale.fulfillmentId)).deliveryStatus).toBeNull()
  })

  it('once charged in full it is handed over and the order closes', async () => {
    const sale = await sell(2)
    await setPayLater(false)
    await addOrderPaymentService(userId, storeId, { orderId: sale.orderId, payments: [{ method: 'CASH', amount: 200 }] })

    await move(sale, { pickupStatus: 'PICKED_UP' })

    expect((await orderOf(sale.orderId)).lifecycleStatus).toBe('COMPLETED')
    expect(await stock()).toBe(8)
  })
})

describe('"Envíos/retiros sin pago" on: handed over with a confirmation', () => {
  it('asks first, with what is due; nothing moves until confirmed', async () => {
    const sale = await sell(2)

    let messageValues: Record<string, unknown> | undefined
    try {
      await move(sale, { pickupStatus: 'PICKED_UP' })
    } catch (error) {
      expect((error as Error).message).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED)
      messageValues = (error as Error & { messageValues?: Record<string, unknown> }).messageValues
    }

    expect(messageValues).toEqual({ amount: 200, step: 'PICKED_UP' })
    expect((await fulfillmentOf(sale.fulfillmentId)).status).toBe('PENDING')
    expect(await stock()).toBe(10)
  })

  it('confirmed: the stock leaves now, it is noted, and a later payment does not deduct again', async () => {
    const sale = await sell(2)

    await move(sale, { pickupStatus: 'PICKED_UP', confirmUnpaidHandover: true })

    expect(await stock()).toBe(8)
    expect((await fulfillmentOf(sale.fulfillmentId)).status).toBe('COMPLETED')
    expect((await orderOf(sale.orderId)).lifecycleStatus).toBe('OPEN')
    const notes = await unpaidHandoverNotes(sale.orderId)
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ amountDue: 200, step: 'PICKED_UP' })

    await addOrderPaymentService(userId, storeId, { orderId: sale.orderId, payments: [{ method: 'CASH', amount: 200 }] })

    expect(await stock()).toBe(8)
    expect((await orderOf(sale.orderId)).lifecycleStatus).toBe('COMPLETED')
    expect(await prisma.inventoryMovement.count({ where: { orderId: sale.orderId, type: 'SALE_DEDUCT' } })).toBe(1)
  })

  it("a seña's reservation is used up when it is handed over", async () => {
    const sale = await sell(2, { checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 50 }] })

    await move(sale, { pickupStatus: 'PICKED_UP', confirmUnpaidHandover: true })

    expect(await stock()).toBe(8)
    expect(await prisma.inventoryReservation.count({ where: { orderId: sale.orderId, status: 'ACTIVE' } })).toBe(0)
    expect((await unpaidHandoverNotes(sale.orderId))[0]).toMatchObject({ amountDue: 150 })
  })

  it('units sold to someone else meanwhile: handed over anyway, stock never negative, the gap noted', async () => {
    const sale = await sell(2)
    await setStock(1)

    await move(sale, { pickupStatus: 'PICKED_UP', confirmUnpaidHandover: true })

    expect(await stock()).toBe(0)
    const notes = await unpaidHandoverNotes(sale.orderId)
    expect(notes[0].stockWarnings).toEqual([expect.objectContaining({ code: 'STOCK_SHORT', quantity: 1 })])
  })

  it('a step that hands nothing over is not asked about', async () => {
    const sale = await sell(1)

    await move(sale, { pickupStatus: 'READY_FOR_PICKUP' })

    expect((await fulfillmentOf(sale.fulfillmentId)).pickupStatus).toBe('READY_FOR_PICKUP')
    expect(await stock()).toBe(10)
  })

  it('a delivery dispatched unpaid deducts once, and "delivered" asks again', async () => {
    const sale = await sell(1, { fulfillmentType: 'DELIVERY', deliveryAddress: ADDRESS })

    await move(sale, { deliveryStatus: 'IN_TRANSIT', carrier: 'Moto', trackingNumber: 'M-1', confirmUnpaidHandover: true })
    expect(await stock()).toBe(9)

    expect(await rejectionOf(move(sale, { deliveryStatus: 'DELIVERED' }))).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED)
    await move(sale, { deliveryStatus: 'DELIVERED', confirmUnpaidHandover: true })

    expect(await stock()).toBe(9)
    expect(await unpaidHandoverNotes(sale.orderId)).toHaveLength(2)
  })
})

describe('a payment voided after dispatching', () => {
  it('"delivered" asks (on) or is rejected (off), and the stock is not deducted again', async () => {
    const sale = await sell(1, {
      fulfillmentType: 'DELIVERY',
      deliveryAddress: ADDRESS,
      checkoutMode: 'PAID',
      payments: [{ method: 'CASH', amount: 100 }],
    })
    await move(sale, { deliveryStatus: 'IN_TRANSIT', carrier: 'Moto', trackingNumber: 'M-2' })
    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: sale.orderId } })
    await voidOrderPaymentService(userId, storeId, { orderId: sale.orderId, paymentId: payment.id })

    expect(await rejectionOf(move(sale, { deliveryStatus: 'DELIVERED' }))).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED)
    await setPayLater(false)
    expect(await rejectionOf(move(sale, { deliveryStatus: 'DELIVERED', confirmUnpaidHandover: true }))).toBe(
      ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_NOT_ALLOWED,
    )
    expect(await stock()).toBe(9)
  })
})

describe('cancelling never puts back what was handed over', () => {
  it('a "pay later" taken unpaid: "restock all" leaves the stock as it is', async () => {
    const sale = await sell(2)
    await move(sale, { pickupStatus: 'PICKED_UP', confirmUnpaidHandover: true })

    await cancelOrderService({ orderId: sale.orderId, cancelledByUserId: userId, stockReturnMode: 'RESTOCK_ALL' })

    expect(await stock()).toBe(8)
    expect((await orderOf(sale.orderId)).lifecycleStatus).toBe('CANCELLED')
    expect((await fulfillmentOf(sale.fulfillmentId)).status).toBe('COMPLETED')
    const cancelled = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'CANCELLED' } })
    expect((cancelled.metadata as Record<string, unknown>).handedOverNotRestocked).toHaveLength(1)
  })

  it('a delivery still on its way is put back, like before', async () => {
    const sale = await sell(1, {
      fulfillmentType: 'DELIVERY',
      deliveryAddress: ADDRESS,
      checkoutMode: 'PAID',
      payments: [{ method: 'CASH', amount: 100 }],
    })
    await move(sale, { deliveryStatus: 'IN_TRANSIT', carrier: 'Moto', trackingNumber: 'M-3' })
    expect(await stock()).toBe(9)

    await cancelOrderService({ orderId: sale.orderId, cancelledByUserId: userId, stockReturnMode: 'RESTOCK_ALL' })

    expect(await stock()).toBe(10)
  })
})
