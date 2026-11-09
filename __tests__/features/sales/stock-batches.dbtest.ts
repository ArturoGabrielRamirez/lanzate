/**
 * Stock & Batches in both channels — Integration Tests (point 11)
 *
 * Runs the real services against the dev DB (like pos-order-server-pricing.test.ts):
 * - the POS respects online reservations (no overselling, clear error);
 * - one deduction path for stock + lots, whatever the payment flow (POS paid,
 *   pay later, reservation consumption), one SALE_DEDUCT per order item;
 * - good lots first; expired lots at the POS only with the cashier's
 *   confirmation (offline sales record it instead); held lots never;
 * - reservations keep their good units: a POS sale falls to expired lots;
 * - cancel/refund restock only what was deducted, back to the same lots, and
 *   stock always equals the sum of the lots (no phantom stock on the next lot).
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { createBatchService } from '@/features/product-expiry/services/create-batch.service'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data'
import { getStockAvailabilityBatchData } from '@/features/sales/data/get-stock-availability-batch.data'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { getStockWarnings } from '@/features/sales/utils/stock-warnings'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'stock-batches-test@example.com'

let userId: string
let storeId: string
let branchId: string
let remeraId: string
let remeraVariant: string
let yogurId: string
let yogurVariant: string

const daysFromNow = (days: number) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + days)
  return d
}

async function cleanup(email: string) {
  const where = { order: { store: { owner: { email } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: { owner: { email } } } } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.productBatch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

/** Lots for the yogur at the branch; stock is set to their sum (the invariant). */
async function setLots(lots: Array<{ quantity: number; expiresInDays: number; held?: boolean }>) {
  await prisma.batchConsumption.deleteMany({ where: { variantId: yogurVariant } })
  await prisma.productBatch.deleteMany({ where: { variantId: yogurVariant } })
  const created = []
  for (const lot of lots) {
    created.push(
      await prisma.productBatch.create({
        data: {
          storeId,
          productId: yogurId,
          variantId: yogurVariant,
          branchId,
          quantity: lot.quantity,
          expiryDate: daysFromNow(lot.expiresInDays),
          receivedAt: daysFromNow(-30),
          holdStatus: lot.held ? 'PENDING_CREDIT' : null,
        },
      }),
    )
  }
  const sum = lots.reduce((s, l) => s + l.quantity, 0)
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: yogurVariant, branchId } },
    create: { variantId: yogurVariant, branchId, quantity: sum },
    update: { quantity: sum },
  })
  return created
}

async function setRemeraStock(quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: remeraVariant, branchId } },
    create: { variantId: remeraVariant, branchId, quantity },
    update: { quantity },
  })
}

async function stockOf(variantId: string) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

async function lotQuantities(lots: Array<{ id: string }>) {
  const rows = await prisma.productBatch.findMany({ where: { id: { in: lots.map((l) => l.id) } } })
  return lots.map((l) => rows.find((r) => r.id === l.id)?.quantity)
}

async function expectInvariant() {
  const { _sum } = await prisma.productBatch.aggregate({
    where: { variantId: yogurVariant, branchId, quantity: { gt: 0 } },
    _sum: { quantity: true },
  })
  expect(await stockOf(yogurVariant)).toBe(_sum.quantity ?? 0)
}

function yogurSale(quantity: number, overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId: yogurVariant, productId: yogurId, quantity, price: 100 }],
    payments: [{ method: 'CASH', amount: 100 * quantity }],
    ...overrides,
  }
}

async function expectPosError(promise: Promise<unknown>, message: string) {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(PosOrderError)
    expect((error as Error).message).toBe(message)
    return error as PosOrderError
  }
  throw new Error(`Expected ${message}`)
}

async function reserveOnline(variantId: string, productId: string, quantity: number) {
  return createStorefrontOrderService(null, {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    // A new buyer each time: block 3 allows 3 unpaid online orders per email
    customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
  })
}

beforeAll(async () => {
  await cleanup(OWNER_EMAIL)
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'stock-batches', supabaseId: 'stock-batches' } })
  const store = await prisma.store.create({ data: { name: 'Stock Lotes', subdomain: 'stock-lotes-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  const remera = await prisma.product.create({ data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-stock', storeId: store.id } })
  const remeraV = await prisma.productVariant.create({ data: { sku: 'STK-REMERA', price: 100, productId: remera.id, storeId: remera.storeId } })
  const yogur = await prisma.product.create({ data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-stock', storeId: store.id, tracksExpiry: true } })
  const yogurV = await prisma.productVariant.create({ data: { sku: 'STK-YOGUR', price: 100, productId: yogur.id, storeId: yogur.storeId } })
  userId = user.id
  storeId = store.id
  branchId = branch.id
  remeraId = remera.id
  remeraVariant = remeraV.id
  yogurId = yogur.id
  yogurVariant = yogurV.id
})

afterAll(async () => {
  await cleanup(OWNER_EMAIL)
})

beforeEach(async () => {
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
})

describe('POS respects online reservations', () => {
  it('blocks selling units an online buyer reserved, saying why', async () => {
    await setRemeraStock(2)
    await reserveOnline(remeraVariant, remeraId, 2)

    const error = await expectPosError(
      createPosOrderService(userId, {
        storeId,
        branchId,
        items: [{ variantId: remeraVariant, productId: remeraId, quantity: 1, price: 100 }],
        payments: [{ method: 'CASH', amount: 100 }],
      }),
      ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK,
    )
    expect(error.messageValues).toMatchObject({ product: 'Remera', available: 0, reserved: 2 })
    expect(await stockOf(remeraVariant)).toBe(2)
  })

  it('shows the POS what is sellable: reservations, held and expired units apart', async () => {
    await setLots([
      { quantity: 3, expiresInDays: 10 },
      { quantity: 2, expiresInDays: -1 },
      { quantity: 4, expiresInDays: 20, held: true },
    ])
    await reserveOnline(yogurVariant, yogurId, 1)

    const availability = await getStockAvailabilityBatchData([yogurVariant], branchId)
    expect(availability[yogurVariant]).toMatchObject({ tracked: true, available: 2, expired: 2, reserved: 1 })
  })
})

describe('one deduction for stock and lots', () => {
  it('POS paid sale: good lots first, one SALE_DEDUCT and lot consumption per item', async () => {
    const lots = await setLots([
      { quantity: 2, expiresInDays: 20 },
      { quantity: 1, expiresInDays: 5 },
    ])
    const result = await createPosOrderService(userId, yogurSale(2))

    expect(await lotQuantities(lots)).toEqual([1, 0])
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })
    const movements = await prisma.inventoryMovement.findMany({ where: { orderId: result.orderId, type: 'SALE_DEDUCT' } })
    expect(movements.map((m) => [m.orderItemId, m.quantityDelta])).toEqual([[item.id, -2]])
    const consumptions = await prisma.batchConsumption.findMany({ where: { orderItemId: item.id } })
    expect(consumptions.reduce((s, c) => s + c.quantityDelta, 0)).toBe(2)
    await expectInvariant()
  })

  it('pay later: lots are deducted when the order gets paid, not before', async () => {
    const lots = await setLots([{ quantity: 3, expiresInDays: 10 }])
    const order = await createPosOrderService(userId, yogurSale(2, { checkoutMode: 'UNPAID', payments: [] }))
    expect(await lotQuantities(lots)).toEqual([3])

    await addOrderPaymentService(userId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 200 }] })

    expect(await lotQuantities(lots)).toEqual([1])
    await expectInvariant()
  })

  it('a later payment of an order already picked up takes expired units without asking (the goods left) and notes it', async () => {
    const lots = await setLots([{ quantity: 1, expiresInDays: -2 }])
    const order = await createPosOrderService(userId, yogurSale(1, { checkoutMode: 'UNPAID', payments: [] }))

    // Not picked up yet, the cashier is asked (M10)
    await expectPosError(
      addOrderPaymentService(userId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 100 }] }),
      ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED,
    )
    await prisma.orderFulfillment.updateMany({ where: { orderId: order.orderId }, data: { status: 'COMPLETED', pickupStatus: 'PICKED_UP' } })

    await addOrderPaymentService(userId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 100 }] })

    expect(await lotQuantities(lots)).toEqual([0])
    const events = await prisma.orderEvent.findMany({ where: { orderId: order.orderId } })
    expect(getStockWarnings(events)).toEqual([{ code: 'EXPIRED_UNITS_SOLD', productName: 'Yogur', quantity: 1, confirmed: false }])
  })

  it('held lots are never sold', async () => {
    await setLots([
      { quantity: 1, expiresInDays: 10 },
      { quantity: 3, expiresInDays: 10, held: true },
    ])
    await expectPosError(createPosOrderService(userId, yogurSale(2)), ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
  })
})

describe('expired lots', () => {
  it('asks the cashier to confirm before selling expired units', async () => {
    await setLots([
      { quantity: 1, expiresInDays: 10 },
      { quantity: 2, expiresInDays: -2 },
    ])
    const error = await expectPosError(createPosOrderService(userId, yogurSale(2)), ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)
    expect(error.messageValues).toMatchObject({ product: 'Yogur', count: 1 })
  })

  it('sells them once confirmed: good lot first, then expired, and leaves a note on the order', async () => {
    const lots = await setLots([
      { quantity: 1, expiresInDays: 10 },
      { quantity: 2, expiresInDays: -2 },
    ])
    const result = await createPosOrderService(userId, yogurSale(2, { confirmExpiredVariantIds: [yogurVariant] }))

    expect(await lotQuantities(lots)).toEqual([0, 1])
    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getStockWarnings(events)).toEqual([{ code: 'EXPIRED_UNITS_SOLD', productName: 'Yogur', quantity: 1, confirmed: true }])
    await expectInvariant()
  })

  it('never sells more than good + expired units', async () => {
    await setLots([
      { quantity: 1, expiresInDays: 10 },
      { quantity: 1, expiresInDays: -2 },
    ])
    await expectPosError(
      createPosOrderService(userId, yogurSale(3, { confirmExpiredVariantIds: [yogurVariant] })),
      ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK,
    )
  })

  it('offline sales take expired units without asking (the goods already left) and record it', async () => {
    const lots = await setLots([{ quantity: 1, expiresInDays: -2 }])
    const result = await createPosOrderService(userId, yogurSale(1, { offlineQueuedAt: new Date().toISOString() }))

    expect(await lotQuantities(lots)).toEqual([0])
    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getStockWarnings(events)).toEqual([{ code: 'EXPIRED_UNITS_SOLD', productName: 'Yogur', quantity: 1, confirmed: false }])
  })

  it('offline sales without enough stock are recorded with a note (M6, decision 3 replaced)', async () => {
    const lots = await setLots([{ quantity: 1, expiresInDays: 10 }])
    const sale = await createPosOrderService(
      userId,
      yogurSale(2, { offlineQueuedAt: new Date().toISOString(), clientReferenceId: crypto.randomUUID() }),
    )

    expect(await lotQuantities(lots)).toEqual([0])
    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'CREATED' } })
    const offline = (created.metadata as { offline: { warnings: Array<{ code: string; quantity?: number }> } }).offline
    expect(offline.warnings).toContainEqual(expect.objectContaining({ code: 'STOCK_SHORT', quantity: 1 }))
    await expectInvariant()
  })

  it('a POS sale never takes the good units covering an online reservation', async () => {
    const lots = await setLots([
      { quantity: 2, expiresInDays: 10 },
      { quantity: 1, expiresInDays: -2 },
    ])
    const online = await reserveOnline(yogurVariant, yogurId, 2)

    await createPosOrderService(userId, yogurSale(1, { confirmExpiredVariantIds: [yogurVariant] }))
    expect(await lotQuantities(lots)).toEqual([2, 0])

    // The buyer pays (MercadoPago webhook path): the reservation takes the good units
    await prisma.$transaction((tx) =>
      deductOrderStockData({ tx, orderId: online.orderId, createdByUserId: null, tolerateShortStock: true, reservedOnly: true }),
    )
    expect(await lotQuantities(lots)).toEqual([0, 0])
    await expectInvariant()
  })
})

describe('MercadoPago webhook path', () => {
  it('a late capture of a cancelled online order deducts nothing (its reservations were released)', async () => {
    await setRemeraStock(3)
    const online = await reserveOnline(remeraVariant, remeraId, 2)
    await cancelOrderService({ orderId: online.orderId, cancelledByUserId: userId, stockReturnMode: 'RESTOCK_ALL' })

    await prisma.$transaction((tx) =>
      deductOrderStockData({ tx, orderId: online.orderId, createdByUserId: null, tolerateShortStock: true, reservedOnly: true }),
    )
    expect(await stockOf(remeraVariant)).toBe(3)
  })
})

describe('cancel and refund', () => {
  it('cancelling an order that never deducted stock restocks nothing', async () => {
    await setRemeraStock(5)
    const unpaid = await createPosOrderService(userId, {
      storeId,
      branchId,
      items: [{ variantId: remeraVariant, productId: remeraId, quantity: 2, price: 100 }],
      checkoutMode: 'UNPAID',
      payments: [],
    })
    const sena = await createPosOrderService(userId, {
      storeId,
      branchId,
      items: [{ variantId: remeraVariant, productId: remeraId, quantity: 1, price: 100 }],
      checkoutMode: 'RESERVED',
      payments: [{ method: 'CASH', amount: 50 }],
    })

    await cancelOrderService({ orderId: unpaid.orderId, cancelledByUserId: userId, stockReturnMode: 'RESTOCK_ALL' })
    await cancelOrderService({ orderId: sena.orderId, cancelledByUserId: userId, stockReturnMode: 'RESTOCK_ALL' })

    expect(await stockOf(remeraVariant)).toBe(5)
    const reservation = await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId: sena.orderId } })
    expect(reservation.status).toBe('RELEASED')
  })

  it('returning a paid sale puts units back into the same lots; the next lot adds no phantom stock', async () => {
    const lots = await setLots([
      { quantity: 1, expiresInDays: 5 },
      { quantity: 2, expiresInDays: 20 },
    ])

    const sale = await createPosOrderService(userId, yogurSale(2))
    expect(await lotQuantities(lots)).toEqual([0, 1])

    // PAID + PICKUP completes at once — cancel goes through a refund with items returned
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: sale.orderId } })
    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(200),
      actorUserId: userId,
      items: [{ orderItemId: item.id, quantity: 2 }],
      returnToStock: true,
    })

    expect(await lotQuantities(lots)).toEqual([1, 2])
    const net = await prisma.batchConsumption.aggregate({ where: { orderItemId: item.id }, _sum: { quantityDelta: true } })
    expect(net._sum.quantityDelta).toBe(0)
    await expectInvariant()

    await createBatchService({ storeId, productId: yogurId, variantId: yogurVariant, branchId, quantity: 4, expiryDate: daysFromNow(30), receivedAt: new Date() })
    expect(await stockOf(yogurVariant)).toBe(7)
  })

  it('refunding twice never restocks twice', async () => {
    await setLots([{ quantity: 2, expiresInDays: 10 }])
    const sale = await createPosOrderService(userId, yogurSale(1))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: sale.orderId } })
    await createOrderRefundService({ orderId: sale.orderId, amount: new Prisma.Decimal(50), actorUserId: userId, items: [{ orderItemId: item.id, quantity: 1 }], returnToStock: true })
    // The line is fully returned: picking it again is refused, and a money-only refund restocks nothing
    let secondError: string | null = null
    try {
      await createOrderRefundService({ orderId: sale.orderId, amount: new Prisma.Decimal(10), actorUserId: userId, items: [{ orderItemId: item.id, quantity: 1 }], returnToStock: true })
    } catch (error) {
      secondError = (error as Error).message
    }
    expect(secondError).toBe(ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED)
    await createOrderRefundService({ orderId: sale.orderId, amount: new Prisma.Decimal(10), actorUserId: userId, returnToStock: true })

    expect(await stockOf(yogurVariant)).toBe(2)
    await expectInvariant()
  })
})
