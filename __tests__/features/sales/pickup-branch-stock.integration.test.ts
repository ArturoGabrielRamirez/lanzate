/**
 * Pickup at another branch — Integration Tests (sales-m3-pickup-branch.md, audit M3)
 *
 * A POS sale charged at Centro to be picked up at Norte used to deduct stock
 * from Centro and was marked "picked up" at checkout. Now the stock leaves
 * from the fulfillment's branch (Norte) in every flow — paid, pay later, seña,
 * cancel and refund — and the sale waits for Norte to hand it over.
 *
 * Against the real dev DB, with real POS sales.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import type { PosOrderInput } from '@/features/sales/types'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'pickup-branch-test@example.com'

let userId: string
let storeId: string
let centroId: string
let norteId: string
let surId: string
let remera: { productId: string; variantId: string }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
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

async function stockAt(branchId: string) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId: remera.variantId, branchId } } })
  return row?.quantity ?? 0
}

async function setStock(centro: number, norte: number) {
  for (const [branchId, quantity] of [[centroId, centro], [norteId, norte]] as const) {
    await prisma.variantInventory.upsert({
      where: { variantId_branchId: { variantId: remera.variantId, branchId } },
      create: { variantId: remera.variantId, branchId, quantity },
      update: { quantity },
    })
  }
}

/** A POS sale of `quantity` remeras ($100 each) charged at Centro. */
function sell(quantity: number, overrides: Partial<PosOrderInput> = {}) {
  return createPosOrderService(userId, {
    storeId,
    branchId: centroId,
    items: [{ ...remera, quantity, price: 100 }],
    payments: [{ method: 'CASH', amount: quantity * 100 }],
    fulfillmentType: 'PICKUP',
    pickupBranchId: norteId,
    ...overrides,
  })
}

async function fulfillmentOf(orderId: string) {
  return prisma.orderFulfillment.findFirstOrThrow({ where: { orderId } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'pickup-branch', supabaseId: 'pickup-branch' } })
  const store = await prisma.store.create({ data: { name: 'Pickup Branch', subdomain: 'pickup-branch-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  const sur = await prisma.branch.create({ data: { name: 'Sur', storeId: store.id, supportsPickup: false } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }] })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-pickup-branch', storeId: store.id, trackInventory: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'PB-REMERA', price: 100, productId: product.id, trackInventory: true } })

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  surId = sur.id
  remera = { productId: product.id, variantId: variant.id }
})

afterAll(async () => {
  await cleanup()
})

describe('paid sale for pickup at another branch', () => {
  it('deducts from the pickup branch and leaves the till untouched', async () => {
    await setStock(5, 5)
    const sale = await sell(2)

    expect(await stockAt(norteId)).toBe(3)
    expect(await stockAt(centroId)).toBe(5)
    const movements = await prisma.inventoryMovement.findMany({ where: { orderId: sale.orderId, type: 'SALE_DEDUCT' } })
    expect(movements.map((m) => m.branchId)).toEqual([norteId])
  })

  it('rejects when the pickup branch has no stock, even if the till has', async () => {
    await setStock(5, 0)
    expect(await rejectionOf(sell(1))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    expect(await stockAt(centroId)).toBe(5)
  })

  it('waits for the pickup there, and completes when that branch hands it over', async () => {
    await setStock(5, 5)
    const sale = await sell(1)

    const fulfillment = await fulfillmentOf(sale.orderId)
    expect(fulfillment.branchId).toBe(norteId)
    expect(fulfillment.status).toBe('PENDING')
    expect(fulfillment.pickupStatus).toBe('IN_PREPARATION')
    expect(sale.lifecycleStatus).toBe('OPEN')
    expect(sale.paymentStatus).toBe('PAID')

    await updateOrderFulfillmentService({
      orderId: sale.orderId,
      fulfillmentId: fulfillment.id,
      status: 'COMPLETED',
      pickupStatus: 'PICKED_UP',
      actorUserId: userId,
    })
    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } })
    expect(order.lifecycleStatus).toBe('COMPLETED')
  })
})

describe('other flows take the stock from the pickup branch', () => {
  it('pay later: the later payment deducts from the pickup branch', async () => {
    await setStock(5, 5)
    const sale = await sell(2, { checkoutMode: 'UNPAID', payments: [] })
    expect(await stockAt(norteId)).toBe(5)

    await addOrderPaymentService(userId, storeId, { orderId: sale.orderId, payments: [{ method: 'CASH', amount: 200 }] })

    expect(await stockAt(norteId)).toBe(3)
    expect(await stockAt(centroId)).toBe(5)
  })

  it('seña: reserves at the pickup branch and completing it consumes there', async () => {
    await setStock(5, 5)
    const sale = await sell(2, { checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 50 }] })

    const reservations = await prisma.inventoryReservation.findMany({ where: { orderId: sale.orderId } })
    expect(reservations.map((r) => r.branchId)).toEqual([norteId])

    await addOrderPaymentService(userId, storeId, { orderId: sale.orderId, payments: [{ method: 'CASH', amount: 150 }] })

    expect(await stockAt(norteId)).toBe(3)
    expect(await stockAt(centroId)).toBe(5)
    const after = await prisma.inventoryReservation.findMany({ where: { orderId: sale.orderId } })
    expect(after.every((r) => r.status !== 'ACTIVE')).toBe(true)
  })

  it('cancelling puts the units back at the pickup branch', async () => {
    await setStock(5, 5)
    const sale = await sell(2)
    await cancelOrderService({ orderId: sale.orderId, cancelledByUserId: userId, reasonCode: 'CUSTOMER_REQUEST', stockReturnMode: 'RESTOCK_ALL' })

    expect(await stockAt(norteId)).toBe(5)
    expect(await stockAt(centroId)).toBe(5)
  })

  it('a refund puts the units back at the pickup branch', async () => {
    await setStock(5, 5)
    const sale = await sell(2)
    const [line] = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })

    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(100),
      actorUserId: userId,
      items: [{ orderItemId: line.id, quantity: 1 }],
      returnToStock: true,
    })

    expect(await stockAt(norteId)).toBe(4)
    expect(await stockAt(centroId)).toBe(5)
  })
})

describe('pickup branch validation', () => {
  it('rejects a branch that does not take pickups', async () => {
    await setStock(5, 5)
    expect(await rejectionOf(sell(1, { pickupBranchId: surId }))).toBe(ORDER_ERROR_MESSAGES.PICKUP_BRANCH_INVALID)
  })

  it('offline, an unavailable pickup branch falls back to the till and leaves a warning', async () => {
    await setStock(5, 5)
    const sale = await sell(1, { pickupBranchId: surId, offlineQueuedAt: new Date().toISOString() })

    expect(await stockAt(centroId)).toBe(4)
    const fulfillment = await fulfillmentOf(sale.orderId)
    expect(fulfillment.branchId).toBe(centroId)
    expect(fulfillment.status).toBe('COMPLETED')
    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'CREATED' } })
    const warnings = (created.metadata as { offline?: { warnings?: { code: string }[] } }).offline?.warnings ?? []
    expect(warnings.map((w) => w.code)).toContain('PICKUP_BRANCH_UNAVAILABLE')
  })
})

describe('unchanged', () => {
  it('pickup at the till itself still deducts there and completes at checkout', async () => {
    await setStock(5, 5)
    const sale = await sell(1, { pickupBranchId: centroId })

    expect(await stockAt(centroId)).toBe(4)
    expect(await stockAt(norteId)).toBe(5)
    expect(sale.lifecycleStatus).toBe('COMPLETED')
    const fulfillment = await fulfillmentOf(sale.orderId)
    expect(fulfillment.pickupStatus).toBe('PICKED_UP')
  })
})
