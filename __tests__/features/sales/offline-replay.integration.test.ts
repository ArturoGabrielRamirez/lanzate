/**
 * Offline replays — Integration Tests (sales-m6-m8-offline-sales.md, audit M6, M7, M8)
 *
 * A sale the POS charged without connection reaches the server later, through
 * the offline queue, with `offlineQueuedAt`:
 * - M6: missing stock no longer sends it to review — it takes what the branch
 *   has (units apartadas by other orders included, held lots never) and notes
 *   the rest; an offline seña holds what there is.
 * - M7: a replay older than 72 h is dated now; a campaign that is no longer
 *   running only counts if the till applied it.
 * - M8: a campaign paused after the sale is honored on the lines the till applied it to.
 * - The store is notified when an offline sale arrives with warnings.
 *
 * Against the real dev DB, with real POS sales.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'offline-replay-test@example.com'
const CASHIER_EMAIL = 'offline-replay-cashier@example.com'
const HOUR = 60 * 60 * 1000

let ownerId: string
let cashierId: string
let storeId: string
let branchId: string
let remera: { productId: string; variantId: string }
let taza: { productId: string; variantId: string }
let yogur: { productId: string; variantId: string }

async function cleanup() {
  for (const email of [OWNER_EMAIL, CASHIER_EMAIL]) await prisma.notification.deleteMany({ where: { user: { email } } })
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.productBatch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.saleEvent.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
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

async function setStock(variantId: string, quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

async function stockOf(variantId: string) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

type Line = { product: { productId: string; variantId: string }; quantity: number; expectedUnitPrice?: number; expectedSaleEventIds?: string[] }

/** A POS sale of $100 units charged by the cashier; offline when `queuedAt` is given. */
function sell(lines: Line[], { queuedAt, ...overrides }: Partial<PosOrderInput> & { queuedAt?: Date } = {}) {
  const total = lines.reduce((sum, line) => sum + (line.expectedUnitPrice ?? 100) * line.quantity, 0)
  return createPosOrderService(cashierId, {
    storeId,
    branchId,
    items: lines.map((line) => ({
      ...line.product,
      quantity: line.quantity,
      price: 100,
      ...(line.expectedUnitPrice !== undefined ? { expectedUnitPrice: line.expectedUnitPrice } : {}),
      ...(line.expectedSaleEventIds ? { expectedSaleEventIds: line.expectedSaleEventIds } : {}),
    })),
    payments: [{ method: 'CASH', amount: total }],
    fulfillmentType: 'PICKUP',
    ...(queuedAt ? { offlineQueuedAt: queuedAt.toISOString(), clientReferenceId: crypto.randomUUID() } : {}),
    ...overrides,
  })
}

async function offlineWarningsOf(orderId: string): Promise<OfflineSaleWarning[]> {
  const events = await prisma.orderEvent.findMany({ where: { orderId }, select: { type: true, metadata: true, createdAt: true } })
  return getOfflineSaleInfo(events)?.warnings ?? []
}

/** Final unit price per line, by product name (Remera before Taza). */
async function unitPricesOf(orderId: string) {
  const items = await prisma.orderItem.findMany({ where: { orderId }, orderBy: { productNameSnapshot: 'asc' } })
  return items.map((item) => Number(item.price))
}

/** A 20% campaign on the whole store. */
function campaign(data: { status?: 'ACTIVE' | 'PAUSED'; startAt: Date; endAt?: Date | null; createdAt?: Date }) {
  return prisma.saleEvent.create({
    data: { name: '20% off', discountType: 'PERCENTAGE', value: 20, scope: 'ALL_STORE', storeId, status: data.status ?? 'ACTIVE', ...data },
  })
}

/**
 * Each test starts clean: no campaigns, no live reservations. Called at the
 * top of each test — an async afterEach with DB queries never finishes under bun here.
 */
async function resetStore() {
  await prisma.saleEvent.deleteMany({ where: { storeId } })
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId }, status: 'ACTIVE' }, data: { status: 'RELEASED' } })
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'offline-replay', supabaseId: 'offline-replay' } })
  const cashier = await prisma.user.create({ data: { email: CASHIER_EMAIL, username: 'offline-replay-cashier', supabaseId: 'offline-replay-cashier' } })
  const store = await prisma.store.create({ data: { name: 'Offline Replay', subdomain: 'offline-replay-test', ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })

  const make = async (name: string, sku: string, tracksExpiry = false) => {
    const product = await prisma.product.create({
      data: { status: 'ACTIVE', name, slug: `${sku.toLowerCase()}-offline-replay`, storeId: store.id, trackInventory: true, tracksExpiry },
    })
    const variant = await prisma.productVariant.create({ data: { sku, price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })
    return { productId: product.id, variantId: variant.id }
  }

  ownerId = owner.id
  cashierId = cashier.id
  storeId = store.id
  branchId = branch.id
  remera = await make('Remera', 'OR-REMERA')
  taza = await make('Taza', 'OR-TAZA')
  yogur = await make('Yogur', 'OR-YOGUR', true)
})

afterAll(async () => {
  await cleanup()
})

describe('M6 — an offline sale without enough stock is recorded with a note', () => {
  it('takes what there is, never goes negative and notes the rest', async () => {
    await resetStore()
    await setStock(remera.variantId, 1)
    const sale = await sell([{ product: remera, quantity: 3 }], { queuedAt: new Date(Date.now() - HOUR) })

    expect(sale.paymentStatus).toBe('PAID')
    expect(await stockOf(remera.variantId)).toBe(0)
    expect(await offlineWarningsOf(sale.orderId)).toContainEqual({ code: 'STOCK_SHORT', productName: 'Remera', quantity: 2 })
    // Noted once: not repeated in the stock note
    const stockNotes = await prisma.orderEvent.findMany({ where: { orderId: sale.orderId, type: 'NOTE_ADDED' } })
    expect(JSON.stringify(stockNotes)).not.toContain('STOCK_SHORT')
  })

  it('the same sale without the offline marker is still rejected', async () => {
    await resetStore()
    await setStock(remera.variantId, 1)
    expect(await rejectionOf(sell([{ product: remera, quantity: 3 }]))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    expect(await stockOf(remera.variantId)).toBe(1)
  })

  it('uses units apartadas by another order and names it; that order then gets the clear message', async () => {
    await resetStore()
    await setStock(remera.variantId, 3)
    const seña = await sell([{ product: remera, quantity: 3 }], { checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 100 }] })
    const sale = await sell([{ product: remera, quantity: 2 }], { queuedAt: new Date(Date.now() - HOUR) })

    expect(await stockOf(remera.variantId)).toBe(1)
    expect(await offlineWarningsOf(sale.orderId)).toContainEqual({
      code: 'RESERVATIONS_UNCOVERED',
      productName: 'Remera',
      quantity: 2,
      saleNumbers: [String(seña.saleNumber)],
    })

    const error = await rejectionOf(
      addOrderPaymentService(cashierId, storeId, { orderId: seña.orderId, payments: [{ method: 'CASH', amount: 200 }] }),
    )
    expect(error).toBe(ORDER_ERROR_MESSAGES.RESERVED_STOCK_GONE)
  })

  it('never takes units of a held lot', async () => {
    await resetStore()
    await prisma.productBatch.deleteMany({ where: { variantId: yogur.variantId } })
    const lot = { storeId, productId: yogur.productId, variantId: yogur.variantId, branchId, receivedAt: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * HOUR) }
    const held = await prisma.productBatch.create({ data: { ...lot, quantity: 2, holdStatus: 'PENDING_CREDIT' } })
    await prisma.productBatch.create({ data: { ...lot, quantity: 1 } })
    await setStock(yogur.variantId, 3)

    const sale = await sell([{ product: yogur, quantity: 3 }], { queuedAt: new Date(Date.now() - HOUR) })

    expect(await stockOf(yogur.variantId)).toBe(2)
    expect((await prisma.productBatch.findUniqueOrThrow({ where: { id: held.id } })).quantity).toBe(2)
    expect(await offlineWarningsOf(sale.orderId)).toContainEqual({ code: 'STOCK_SHORT', productName: 'Yogur', quantity: 2 })
  })

  it('an offline seña holds what the branch has and notes the rest', async () => {
    await resetStore()
    await setStock(taza.variantId, 1)
    const seña = await sell([{ product: taza, quantity: 3 }], {
      queuedAt: new Date(Date.now() - HOUR),
      checkoutMode: 'RESERVED',
      payments: [{ method: 'CASH', amount: 100 }],
    })

    const reservations = await prisma.inventoryReservation.findMany({ where: { orderId: seña.orderId } })
    expect(reservations.map((r) => r.quantity)).toEqual([1])
    expect(await offlineWarningsOf(seña.orderId)).toContainEqual({ code: 'STOCK_SHORT', productName: 'Taza', quantity: 2 })

    // Completing it later checks the part without a hold like any sale
    const error = await rejectionOf(
      addOrderPaymentService(cashierId, storeId, { orderId: seña.orderId, payments: [{ method: 'CASH', amount: 200 }] }),
    )
    expect(error).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
  })
})

describe('M7 — the offline marker no longer opens the door', () => {
  it('a replay older than 72 h is dated when it arrived', async () => {
    await resetStore()
    await setStock(remera.variantId, 5)
    const queuedAt = new Date(Date.now() - 80 * HOUR)
    const sale = await sell([{ product: remera, quantity: 1 }], { queuedAt })

    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } })
    expect(Date.now() - order.placedAt!.getTime()).toBeLessThan(5 * 60 * 1000)
    expect(await offlineWarningsOf(sale.orderId)).toContainEqual({ code: 'QUEUED_TOO_OLD', queuedAt: queuedAt.toISOString() })
  })

  it('a campaign that ended only counts if the till applied it', async () => {
    await resetStore()
    await setStock(remera.variantId, 5)
    const ended = await campaign({ startAt: new Date(Date.now() - 48 * HOUR), endAt: new Date(Date.now() - 24 * HOUR), createdAt: new Date(Date.now() - 49 * HOUR) })
    const queuedAt = new Date(Date.now() - 30 * HOUR)

    const notCited = await sell([{ product: remera, quantity: 1 }], { queuedAt })
    expect(await unitPricesOf(notCited.orderId)).toEqual([100])

    const cited = await sell([{ product: remera, quantity: 1, expectedUnitPrice: 80, expectedSaleEventIds: [ended.id] }], { queuedAt })
    expect(await unitPricesOf(cited.orderId)).toEqual([80])
  })
})

describe('M8 — the campaign the till saw is honored', () => {
  it('paused after the sale and applied by the till: charged as the till did, without debt', async () => {
    await resetStore()
    await setStock(remera.variantId, 5)
    const paused = await campaign({ status: 'PAUSED', startAt: new Date(Date.now() - 24 * HOUR), createdAt: new Date(Date.now() - 24 * HOUR) })

    const sale = await sell([{ product: remera, quantity: 2, expectedUnitPrice: 80, expectedSaleEventIds: [paused.id] }], {
      queuedAt: new Date(Date.now() - HOUR),
    })

    expect(await unitPricesOf(sale.orderId)).toEqual([80])
    expect(sale.paymentStatus).toBe('PAID')
    expect((await offlineWarningsOf(sale.orderId)).filter((w) => w.code === 'PRICE_DIFFERENCE' || w.code === 'PAYMENT_SHORT')).toEqual([])
  })

  it('a campaign created after the sale does not apply to it', async () => {
    await resetStore()
    await setStock(remera.variantId, 5)
    await campaign({ startAt: new Date(Date.now() - 2 * HOUR) })

    const sale = await sell([{ product: remera, quantity: 1 }], { queuedAt: new Date(Date.now() - HOUR) })
    expect(await unitPricesOf(sale.orderId)).toEqual([100])
  })

  it('applied on one line never discounts another', async () => {
    await resetStore()
    await setStock(remera.variantId, 5)
    await setStock(taza.variantId, 5)
    const paused = await campaign({ status: 'PAUSED', startAt: new Date(Date.now() - 24 * HOUR), createdAt: new Date(Date.now() - 24 * HOUR) })

    const sale = await sell(
      [
        { product: remera, quantity: 1, expectedUnitPrice: 80, expectedSaleEventIds: [paused.id] },
        { product: taza, quantity: 1 },
      ],
      { queuedAt: new Date(Date.now() - HOUR) },
    )
    expect(await unitPricesOf(sale.orderId)).toEqual([80, 100])
  })

  it('a normal sale ignores the paused campaign even if the screen cites it', async () => {
    await resetStore()
    await setStock(remera.variantId, 5)
    const paused = await campaign({ status: 'PAUSED', startAt: new Date(Date.now() - 24 * HOUR), createdAt: new Date(Date.now() - 24 * HOUR) })

    const error = await rejectionOf(sell([{ product: remera, quantity: 1, expectedUnitPrice: 80, expectedSaleEventIds: [paused.id] }]))
    expect(error).toBe(ORDER_ERROR_MESSAGES.PROMO_ENDED)
  })
})

describe('the store hears about offline sales with differences', () => {
  async function notificationsFor(orderId: string) {
    // fire-and-forget: give it a moment
    for (let i = 0; i < 20; i++) {
      const rows = await prisma.notification.findMany({ where: { userId: ownerId, type: 'ORDER_OFFLINE_WARNINGS' } })
      const mine = rows.filter((row) => (row.payload as { orderId?: string }).orderId === orderId)
      if (mine.length > 0) return mine
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    return []
  }

  it('notifies the owner when warnings arrive, and not for a clean one', async () => {
    await resetStore()
    await setStock(remera.variantId, 1)
    const short = await sell([{ product: remera, quantity: 2 }], { queuedAt: new Date(Date.now() - HOUR) })
    expect(await notificationsFor(short.orderId)).toHaveLength(1)

    await setStock(remera.variantId, 5)
    const clean = await sell([{ product: remera, quantity: 1 }], { queuedAt: new Date(Date.now() - HOUR) })
    expect(await notificationsFor(clean.orderId)).toHaveLength(0)
  })
})
