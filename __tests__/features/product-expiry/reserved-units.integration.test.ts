/**
 * Units apartadas can't be taken out — Integration Tests
 * (sales-full-audit-2026-10-28.md, A7 + A8 — bloque 3 de lotes)
 *
 * Units apartadas by an unpaid online order or a POS seña (live reservations)
 * can't leave through a stock operation: reporting (bloque 4) or approving a
 * total loss, an entry error, a renewal or a supplier claim (A7), approving a
 * lower correction, or transferring stock — with or without lots. What isn't apartado can still
 * be taken, and the rejection says how many are apartadas, by which orders,
 * and how many can be taken. Expired online reservations don't count.
 *
 * Units apartadas that left anyway (data from before this) now give the
 * cashier a clear message instead of an internal error.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service'
import { reportBatchForReviewService } from '@/features/product-expiry/services/report-batch-for-review.service'
import { transferInventoryWithBatchesData, transferInventoryData } from '@/features/products/data/transfer-inventory.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'reserved-units-test@example.com'

type Line = { productId: string; variantId: string }

let userId: string
let storeId: string
let centroId: string
let norteId: string
let yogur: Line
let remera: Line

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store: owner } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: owner } } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { store: owner } } })
  await prisma.productBatch.deleteMany({ where: { store: owner } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
  await prisma.orderEvent.deleteMany({ where })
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

/** Awaits a call and returns its error (message + values), or null. Never use expect().rejects here (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<{ message: string; values?: Record<string, unknown> } | null> {
  try {
    await promise
    return null
  } catch (error) {
    return { message: (error as Error).message, values: (error as { messageValues?: Record<string, unknown> }).messageValues }
  }
}

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

async function setStock(line: Line, quantity: number, branchId = centroId) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: line.variantId, branchId } },
    create: { variantId: line.variantId, branchId, quantity },
    update: { quantity },
  })
}

async function stockAt(line: Line, branchId = centroId) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId: line.variantId, branchId } } })
  return row?.quantity ?? 0
}

/** Yogur lots at Centro; stock set to their sum. */
async function setYogurLots(lots: Array<{ quantity: number; held?: boolean }>) {
  const created = []
  for (const lot of lots) {
    created.push(
      await prisma.productBatch.create({
        data: {
          storeId,
          productId: yogur.productId,
          variantId: yogur.variantId,
          branchId: centroId,
          quantity: lot.quantity,
          expiryDate: daysFromNow(20),
          receivedAt: daysFromNow(-5),
          holdStatus: lot.held ? 'PENDING_CREDIT' : null,
        },
      }),
    )
  }
  await setStock(yogur, lots.reduce((sum, lot) => sum + lot.quantity, 0))
  return created
}

async function reserveOnline(line: Line, quantity: number) {
  return createStorefrontOrderService(null, {
    storeId,
    branchId: centroId,
    items: [{ ...line, quantity }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
  })
}

async function saleNumberOf(orderId: string) {
  return (await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).saleNumber
}

/**
 * Reports the lot and approves it. A report that stops sales (bloque 4) is
 * already rejected when filed if it would take units apartadas; a correction
 * is checked at approval, once its new quantity is known.
 */
async function approve(batchId: string, type: 'PERDIDA_TOTAL' | 'CARGA_ERRONEA' | 'CORRECCION_CANTIDAD' | 'RENOVADO' | 'RECLAMO_PROVEEDOR', newQuantity?: number) {
  const adjustment = await reportBatchForReviewService({ batchId, storeId, type, reportedById: userId, reason: 'Prueba apartadas', isOwnerOrHasManageStock: true })
  return approveBatchAdjustmentService({ adjustmentId: adjustment.id, approvedById: userId, isOwnerOrAdmin: true, storeId, newQuantity })
}

function transfer(line: Line, quantity: number, withLots: boolean) {
  const input = { variantId: line.variantId, sourceBranchId: centroId, destinationBranchId: norteId, quantity, createdByUserId: userId }
  return withLots ? transferInventoryWithBatchesData({ ...input, productId: line.productId, storeId }) : transferInventoryData(input)
}

async function lotQuantity(batchId: string) {
  return (await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).quantity
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'reserved-units', supabaseId: 'reserved-units' } })
  const store = await prisma.store.create({ data: { name: 'Apartadas', subdomain: 'reserved-units-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }] })
  const createProduct = async (name: string, sku: string, tracksExpiry: boolean) => {
    const product = await prisma.product.create({
      data: { status: 'ACTIVE', name, slug: `${sku.toLowerCase()}-reserved-units`, storeId: store.id, trackInventory: true, tracksExpiry },
    })
    const variant = await prisma.productVariant.create({ data: { sku, price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })
    return { productId: product.id, variantId: variant.id }
  }

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  yogur = await createProduct('Yogur', 'RU-YOGUR', true)
  remera = await createProduct('Remera', 'RU-REMERA', false)
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
  await prisma.batchConsumption.deleteMany({ where: { batch: { storeId } } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { storeId } } })
  await prisma.productBatch.deleteMany({ where: { storeId } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { storeId } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { storeId } } } })
})

describe('approving a report (A8)', () => {
  it('a total loss that would take units apartadas is rejected, saying by which order and how many can go', async () => {
    const [lotA] = await setYogurLots([{ quantity: 3 }, { quantity: 2 }])
    const order = await reserveOnline(yogur, 3)

    const error = await rejectionOf(approve(lotA.id, 'PERDIDA_TOTAL'))

    expect(error?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    expect(error?.values).toEqual({ reserved: 3, orders: `#${await saleNumberOf(order.orderId)}`, max: 2 })
    expect([await lotQuantity(lotA.id), await stockAt(yogur)]).toEqual([3, 5])
  })

  it('a total loss is approved when the rest still covers what is apartado', async () => {
    const [lotA] = await setYogurLots([{ quantity: 3 }, { quantity: 2 }])
    await reserveOnline(yogur, 2)

    expect(await rejectionOf(approve(lotA.id, 'PERDIDA_TOTAL'))).toBeNull()
    expect(await stockAt(yogur)).toBe(2)
  })

  it('an entry error and a lower correction follow the same rule; a higher correction never blocks', async () => {
    const [lot] = await setYogurLots([{ quantity: 5 }])
    await reserveOnline(yogur, 3)

    expect((await rejectionOf(approve(lot.id, 'CARGA_ERRONEA')))?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    expect((await rejectionOf(approve(lot.id, 'CORRECCION_CANTIDAD', 1)))?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    // The rejected approval leaves that correction pending: approve it with a number that fits
    const pending = await prisma.batchAdjustment.findFirstOrThrow({ where: { batchId: lot.id, status: 'PENDING' } })
    expect(
      await rejectionOf(approveBatchAdjustmentService({ adjustmentId: pending.id, approvedById: userId, isOwnerOrAdmin: true, storeId, newQuantity: 3 })),
    ).toBeNull()
    expect(await rejectionOf(approve(lot.id, 'CORRECCION_CANTIDAD', 9))).toBeNull()
    expect(await stockAt(yogur)).toBe(9)
  })

  it('a renewal takes the whole lot out of sale while under review, so it follows the rule too', async () => {
    const [lot] = await setYogurLots([{ quantity: 5 }])
    await reserveOnline(yogur, 4)

    expect((await rejectionOf(approve(lot.id, 'RENOVADO', 4)))?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)

    await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
    expect(await rejectionOf(approve(lot.id, 'RENOVADO', 2))).toBeNull()
  })

  it('writing off a lot already on supplier claim never blocks: those units were not covering anything', async () => {
    const [held] = await setYogurLots([{ quantity: 2, held: true }, { quantity: 3 }])
    await reserveOnline(yogur, 3)

    expect(await rejectionOf(approve(held.id, 'PERDIDA_TOTAL'))).toBeNull()
    expect(await stockAt(yogur)).toBe(3)
  })
})

describe('putting a lot on supplier claim (A7)', () => {
  it('is rejected when its units are needed for what is apartado, and allowed when they are not', async () => {
    const [lotA] = await setYogurLots([{ quantity: 3 }, { quantity: 2 }])
    await reserveOnline(yogur, 3)

    expect((await rejectionOf(approve(lotA.id, 'RECLAMO_PROVEEDOR')))?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    expect((await prisma.productBatch.findUniqueOrThrow({ where: { id: lotA.id } })).holdStatus).toBeNull()

    await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
    expect(await rejectionOf(approve(lotA.id, 'RECLAMO_PROVEEDOR'))).toBeNull()
    expect((await prisma.productBatch.findUniqueOrThrow({ where: { id: lotA.id } })).holdStatus).toBe('PENDING_CREDIT')
  })
})

describe('transferring (A8)', () => {
  it('a product without lots keeps its units apartadas at the source', async () => {
    await setStock(remera, 5)
    await reserveOnline(remera, 3)

    const error = await rejectionOf(transfer(remera, 3, false))
    expect([error?.message, error?.values?.max]).toEqual([PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE, 2])
    expect(await stockAt(remera)).toBe(5)

    expect(await rejectionOf(transfer(remera, 2, false))).toBeNull()
    expect([await stockAt(remera), await stockAt(remera, norteId)]).toEqual([3, 2])
  })

  it('a product with lots too', async () => {
    await setYogurLots([{ quantity: 4 }])
    await reserveOnline(yogur, 3)

    expect((await rejectionOf(transfer(yogur, 2, true)))?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    expect(await rejectionOf(transfer(yogur, 1, true))).toBeNull()
  })

  it('a POS seña counts as apartado; an expired online reservation does not', async () => {
    await setStock(remera, 4)
    await createPosOrderService(userId, {
      storeId,
      branchId: centroId,
      checkoutMode: 'RESERVED',
      items: [{ ...remera, quantity: 2, price: 100 }],
      payments: [{ method: 'CASH', amount: 50 }],
    })
    expect((await rejectionOf(transfer(remera, 3, false)))?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)

    await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
    await reserveOnline(remera, 2)
    await prisma.inventoryReservation.updateMany({ where: { order: { storeId }, status: 'ACTIVE' }, data: { expiresAt: daysFromNow(-1) } })
    expect(await rejectionOf(transfer(remera, 3, false))).toBeNull()
  })
})

describe('units apartadas that left anyway', () => {
  it('give the cashier a clear message when the order is charged', async () => {
    await setStock(remera, 2)
    const order = await reserveOnline(remera, 2)
    // Before A8 a transfer or a write-off could take them
    await setStock(remera, 0)

    const error = await rejectionOf(addOrderPaymentService(userId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 200 }] }))

    expect(error?.message).toBe(ORDER_ERROR_MESSAGES.RESERVED_STOCK_GONE)
    expect(error?.values).toEqual({ product: 'Remera', available: 0 })
  })
})
