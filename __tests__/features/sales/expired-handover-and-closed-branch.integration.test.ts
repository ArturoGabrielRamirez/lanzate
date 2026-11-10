/**
 * Expired units are asked about when the goods change hands, and refunds of
 * a closed branch go back to an open one — Integration Tests
 * (sales-full-audit-2026-10-28.md, M10 and M12 — bloque 5 de lotes)
 *
 * M10
 * - Charging at the counter an order not picked up yet (an online order, a
 *   pay-later sale) asks the cashier about units from expired lots — also when
 *   the lot that covered the reservation expired while the order waited.
 * - An order already picked up just takes them and notes it: they left.
 * - Expired units nobody confirmed (a Mercado Pago payment) are asked about
 *   when the order is picked up, dispatched or delivered; once acknowledged,
 *   or confirmed at the counter, it doesn't ask again.
 *
 * M12
 * - A refund of a sale of a branch archived since needs the branch the units
 *   go back to; the stock and the lot (when the lot moved there) go back
 *   together, and the movement remembers the archived branch.
 *
 * Against the real dev DB.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data'
import { getRefundReturnBranchOptionsData } from '@/features/sales/data/refund-return-branch.data'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'expired-handover-test@example.com'

let userId: string
let storeId: string
let centroId: string
let norteId: string
let productId: string
let variantId: string

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store: owner } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: owner } } })
  await prisma.productBatch.deleteMany({ where: { store: owner } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: owner } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: owner } } })
  await prisma.branch.deleteMany({ where: { store: owner } })
  await prisma.store.deleteMany({ where: owner })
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

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

/** One lot at `branchId`; stock there set to it. */
async function setLot(quantity: number, expiresInDays: number, branchId = centroId) {
  const lot = await prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId, quantity, expiryDate: daysFromNow(expiresInDays), receivedAt: daysFromNow(-10) },
  })
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
  return lot
}

async function stockAt(branchId: string) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

async function lotQuantity(batchId: string) {
  return (await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).quantity
}

async function onlineOrder(quantity: number) {
  return createStorefrontOrderService(null, {
    storeId,
    branchId: centroId,
    items: [{ productId, variantId, quantity }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
  })
}

function payAtCounter(orderId: string, amount: number, confirmExpiredVariantIds?: string[]) {
  return addOrderPaymentService(userId, storeId, { orderId, payments: [{ method: 'CASH', amount }], confirmExpiredVariantIds })
}

async function fulfillmentOf(orderId: string) {
  return prisma.orderFulfillment.findFirstOrThrow({ where: { orderId } })
}

async function pickUp(orderId: string, confirmExpiredHandover = false, confirmUnpaidHandover = false) {
  const fulfillment = await fulfillmentOf(orderId)
  return updateOrderFulfillmentService({
    orderId,
    fulfillmentId: fulfillment.id,
    pickupStatus: 'PICKED_UP',
    actorUserId: userId,
    confirmExpiredHandover,
    confirmUnpaidHandover,
  })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'expired-handover', supabaseId: 'expired-handover' } })
  const store = await prisma.store.create({ data: { name: 'Entregas', subdomain: 'expired-handover-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }, { branchId: norte.id, method: 'CASH' }] })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-expired-handover', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'EH-YOGUR', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.branch.update({ where: { id: norteId }, data: { deletedAt: null, stockMovedToBranchId: null } })
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
  await prisma.batchConsumption.deleteMany({ where: { variantId } })
  await prisma.productBatch.deleteMany({ where: { variantId } })
  await prisma.inventoryMovement.deleteMany({ where: { variantId } })
  await prisma.variantInventory.deleteMany({ where: { variantId } })
})

describe('charging at the counter an order not picked up yet (M10)', () => {
  it('an online order whose lot expired while it waited asks the cashier', async () => {
    const lot = await setLot(2, 10)
    const order = await onlineOrder(2)
    await prisma.productBatch.update({ where: { id: lot.id }, data: { expiryDate: daysFromNow(-1) } })

    expect(await rejectionOf(payAtCounter(order.orderId, 200))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)
    expect(await lotQuantity(lot.id)).toBe(2)

    await payAtCounter(order.orderId, 200, [variantId])
    expect(await lotQuantity(lot.id)).toBe(0)

    // Confirmed at the counter: handing it over doesn't ask again
    expect(await rejectionOf(pickUp(order.orderId))).toBeNull()
  })

  it('a pay-later sale charged later asks too; one already picked up took them when handed over', async () => {
    const lot = await setLot(1, -2)
    const sale = await createPosOrderService(userId, {
      storeId,
      branchId: centroId,
      checkoutMode: 'UNPAID',
      items: [{ productId, variantId, quantity: 1, price: 100 }],
    })
    expect(await rejectionOf(payAtCounter(sale.orderId, 100))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)

    // The customer takes it unpaid (D7): the stock leaves then, expired units
    // included, so whoever hands it over is asked about them too
    expect(await rejectionOf(pickUp(sale.orderId, false, true))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_HANDOVER_CONFIRMATION_REQUIRED)
    expect(await rejectionOf(pickUp(sale.orderId, true, true))).toBeNull()
    expect(await lotQuantity(lot.id)).toBe(0)

    // Paid later: nothing left to take, nothing asked
    expect(await rejectionOf(payAtCounter(sale.orderId, 100))).toBeNull()
    expect(await lotQuantity(lot.id)).toBe(0)
  })
})

describe('handing over expired units nobody confirmed (M10)', () => {
  it('picking up asks once, then remembers it was acknowledged', async () => {
    const lot = await setLot(2, 10)
    const order = await onlineOrder(2)
    await prisma.productBatch.update({ where: { id: lot.id }, data: { expiryDate: daysFromNow(-1) } })
    // What a Mercado Pago payment does: takes the units without anyone to ask
    await prisma.$transaction((tx) =>
      deductOrderStockData({ tx, orderId: order.orderId, createdByUserId: null, tolerateShortStock: true, reservedOnly: true }),
    )
    // ...and charges it, so handing it over isn't an unpaid handover (D7)
    await prisma.order.update({ where: { id: order.orderId }, data: { paymentStatus: 'PAID', paidTotal: 200 } })

    expect(await rejectionOf(pickUp(order.orderId))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_HANDOVER_CONFIRMATION_REQUIRED)
    expect((await fulfillmentOf(order.orderId)).pickupStatus).not.toBe('PICKED_UP')

    expect(await rejectionOf(pickUp(order.orderId, true))).toBeNull()
    expect((await fulfillmentOf(order.orderId)).pickupStatus).toBe('PICKED_UP')
    const ack = await prisma.orderEvent.findFirst({ where: { orderId: order.orderId, type: 'NOTE_ADDED', actorUserId: userId } })
    expect(ack?.metadata).toMatchObject({ expiredUnitsAcknowledged: true })
  })
})

describe('refunding a sale of a closed branch (M12)', () => {
  async function saleAtNorte() {
    const lot = await setLot(3, 20, norteId)
    const sale = await createPosOrderService(userId, {
      storeId,
      branchId: norteId,
      items: [{ productId, variantId, quantity: 2, price: 100 }],
      payments: [{ method: 'CASH', amount: 200 }],
    })
    const [line] = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })
    return { lot, sale, line }
  }

  function refund(orderId: string, orderItemId: string, returnBranchId?: string | null) {
    return createOrderRefundService({
      orderId,
      amount: new Prisma.Decimal(200),
      actorUserId: userId,
      items: [{ orderItemId, quantity: 2 }],
      returnToStock: true,
      returnBranchId,
    })
  }

  it('closed with its stock moved: asks where, suggests the branch that got it, and stock and lot go back together', async () => {
    const { lot, sale, line } = await saleAtNorte()
    // Closing Norte moves its stock and lots to Centro
    await prisma.branch.update({ where: { id: norteId }, data: { deletedAt: new Date(), stockMovedToBranchId: centroId } })
    await prisma.productBatch.update({ where: { id: lot.id }, data: { branchId: centroId } })
    await prisma.variantInventory.update({ where: { variantId_branchId: { variantId, branchId: norteId } }, data: { quantity: 0 } })
    await prisma.variantInventory.create({ data: { variantId, branchId: centroId, quantity: 1 } })

    expect(await getRefundReturnBranchOptionsData(prisma, sale.orderId, storeId)).toEqual({
      required: true,
      suggestedBranchId: centroId,
      branches: [{ id: centroId, name: 'Centro' }],
    })
    expect(await rejectionOf(refund(sale.orderId, line.id))).toBe(ORDER_ERROR_MESSAGES.RETURN_BRANCH_REQUIRED)
    expect(await prisma.orderRefund.count({ where: { orderId: sale.orderId } })).toBe(0)
    expect(await rejectionOf(refund(sale.orderId, line.id, norteId))).toBe(ORDER_ERROR_MESSAGES.RETURN_BRANCH_INVALID)

    await refund(sale.orderId, line.id, centroId)

    expect([await stockAt(centroId), await stockAt(norteId), await lotQuantity(lot.id)]).toEqual([3, 0, 3])
    const movement = await prisma.inventoryMovement.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'RETURN_RESTOCK' } })
    expect([movement.branchId, movement.metadata]).toEqual([centroId, { archivedBranchId: norteId }])
  })

  it('closed with its stock discarded: units come back as stock without a lot at the chosen branch', async () => {
    const { lot, sale, line } = await saleAtNorte()
    await prisma.branch.update({ where: { id: norteId }, data: { deletedAt: new Date() } })
    await prisma.productBatch.update({ where: { id: lot.id }, data: { quantity: 0 } })
    await prisma.variantInventory.update({ where: { variantId_branchId: { variantId, branchId: norteId } }, data: { quantity: 0 } })

    expect((await getRefundReturnBranchOptionsData(prisma, sale.orderId, storeId)).suggestedBranchId).toBe(centroId)

    await refund(sale.orderId, line.id, centroId)

    expect([await stockAt(centroId), await stockAt(norteId), await lotQuantity(lot.id)]).toEqual([2, 0, 0])
  })

  it('an open branch keeps working as before, without asking', async () => {
    const { lot, sale, line } = await saleAtNorte()

    expect((await getRefundReturnBranchOptionsData(prisma, sale.orderId, storeId)).required).toBe(false)
    await refund(sale.orderId, line.id)

    expect([await stockAt(norteId), await lotQuantity(lot.id)]).toEqual([3, 3])
  })
})
