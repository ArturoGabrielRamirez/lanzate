/**
 * Lot changes move stock by their difference — Integration Tests
 * (sales-full-audit-2026-10-28.md, A10)
 *
 * Before: creating a lot, approving a report (total loss, renewal, entry
 * error, quantity correction), resolving a partial credit or transferring
 * lots reset stock to SUM(lots). A gap between stock and lots that was
 * already there (stock without a lot, units returned without a lot record —
 * M11) was silently erased or invented, with no trace in the history. The
 * approval also read the lot before its transaction, so units sold meanwhile
 * came back with a renewal, and two approvals of one report both applied.
 *
 * Now each of them adds or takes exactly what the lot changed, leaves a
 * MANUAL_ADJUSTMENT movement with its reason, and never takes stock below 0.
 * The "undeclared stock" check compares stock with what the lots add up to.
 *
 * Against the real dev DB.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { BATCH_STOCK_MOVEMENT_REASONS } from '@/features/product-expiry/constants'
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { hasUndeclaredStockData } from '@/features/product-expiry/data/has-undeclared-stock.data'
import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service'
import { createBatchService } from '@/features/product-expiry/services/create-batch.service'
import { resolveBatchHoldService } from '@/features/product-expiry/services/resolve-batch-hold.service'
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { transferInventoryWithBatchesData } from '@/features/products/data/transfer-inventory.data'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'batch-stock-delta-test@example.com'

let userId: string
let storeId: string
let centroId: string
let norteId: string
let productId: string
let variantId: string

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store: owner } }
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: owner } } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { store: owner } } })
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

async function stockAt(branchId = centroId) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

async function setStock(quantity: number, branchId = centroId) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

/** A lot written straight to the DB, without touching stock — tests set stock apart to build gaps. */
async function addLot(quantity: number, branchId = centroId, extra: { held?: boolean } = {}) {
  return prisma.productBatch.create({
    data: {
      storeId,
      productId,
      variantId,
      branchId,
      quantity,
      expiryDate: daysFromNow(30),
      receivedAt: daysFromNow(-5),
      holdStatus: extra.held ? 'PENDING_CREDIT' : null,
    },
  })
}

async function lotQuantity(batchId: string) {
  return (await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).quantity
}

async function report(batchId: string, type: 'PERDIDA_TOTAL' | 'RENOVADO' | 'CARGA_ERRONEA' | 'CORRECCION_CANTIDAD') {
  return prisma.batchAdjustment.create({ data: { batchId, type, reason: 'Prueba A10', reportedById: userId } })
}

function approve(adjustmentId: string, extra: { newQuantity?: number } = {}) {
  return approveBatchAdjustmentService({ adjustmentId, approvedById: userId, isOwnerOrAdmin: true, storeId, ...extra })
}

async function lotMovements() {
  return prisma.inventoryMovement.findMany({
    where: { variantId, type: 'MANUAL_ADJUSTMENT' },
    orderBy: { createdAt: 'asc' },
  })
}

function reasonOf(movement: { metadata: Prisma.JsonValue }) {
  return (movement.metadata as { reason: string }).reason
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'batch-stock-delta', supabaseId: 'batch-stock-delta' } })
  const store = await prisma.store.create({ data: { name: 'Lotes A10', subdomain: 'batch-stock-delta-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }] })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-batch-stock-delta', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'BSD-YOGUR', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })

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
  await prisma.batchConsumption.deleteMany({ where: { variantId } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { variantId } } })
  await prisma.productBatch.deleteMany({ where: { variantId } })
  await prisma.inventoryMovement.deleteMany({ where: { variantId } })
  await prisma.variantInventory.deleteMany({ where: { variantId } })
})

describe('creating a lot', () => {
  it('adds its units to the stock already there, and records it', async () => {
    await setStock(3)

    const lot = await createBatchService({
      storeId, productId, variantId, branchId: centroId, quantity: 5, expiryDate: daysFromNow(30), receivedAt: new Date(), createdByUserId: userId,
    })

    expect(await stockAt()).toBe(8)
    const [movement] = await lotMovements()
    expect([movement.quantityDelta, movement.branchId, movement.createdByUserId, reasonOf(movement)]).toEqual([
      5, centroId, userId, BATCH_STOCK_MOVEMENT_REASONS.BATCH_CREATED,
    ])
    expect(movement.metadata).toMatchObject({ batchId: lot.id, previousQuantity: 3, newQuantity: 8 })
  })

  it('creates the stock row of a branch that had none', async () => {
    await createBatchService({ storeId, productId, variantId, branchId: norteId, quantity: 4, expiryDate: daysFromNow(30), receivedAt: new Date() })
    expect(await stockAt(norteId)).toBe(4)
  })

  it('rejects a variant of another product', async () => {
    const other = await prisma.product.create({ data: { name: 'Otro', slug: 'otro-batch-stock-delta', storeId, tracksExpiry: true } })
    const otherVariant = await prisma.productVariant.create({ data: { sku: 'BSD-OTRO', price: 1, productId: other.id, storeId: other.storeId } })

    const error = await rejectionOf(
      createBatchService({ storeId, productId, variantId: otherVariant.id, branchId: centroId, quantity: 4, expiryDate: daysFromNow(30), receivedAt: new Date() }),
    )
    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND)
    expect(await prisma.productBatch.count({ where: { variantId: otherVariant.id } })).toBe(0)
    await prisma.productVariant.delete({ where: { id: otherVariant.id } })
    await prisma.product.delete({ where: { id: other.id } })
  })
})

describe('approving a report', () => {
  it('a total loss takes exactly the lot, not the stock without a lot', async () => {
    const lot = await addLot(5)
    await setStock(7)

    await approve((await report(lot.id, 'PERDIDA_TOTAL')).id)

    expect(await lotQuantity(lot.id)).toBe(0)
    expect(await stockAt()).toBe(2)
    const [movement] = await lotMovements()
    expect([movement.quantityDelta, reasonOf(movement)]).toEqual([-5, BATCH_STOCK_MOVEMENT_REASONS.BATCH_TOTAL_LOSS])
  })

  it('an entry error and a correction move stock by what the lot changed', async () => {
    const wrong = await addLot(4)
    const counted = await addLot(6)
    await setStock(10)

    await approve((await report(wrong.id, 'CARGA_ERRONEA')).id)
    expect(await stockAt()).toBe(6)
    await approve((await report(counted.id, 'CORRECCION_CANTIDAD')).id, { newQuantity: 2 })
    expect(await stockAt()).toBe(2)

    expect((await lotMovements()).map((m) => [m.quantityDelta, reasonOf(m)])).toEqual([
      [-4, BATCH_STOCK_MOVEMENT_REASONS.BATCH_ENTRY_ERROR],
      [-4, BATCH_STOCK_MOVEMENT_REASONS.BATCH_QUANTITY_CORRECTION],
    ])
  })

  it('a renewal uses the lot as it is at approval: units returned to it meanwhile are kept', async () => {
    const lot = await addLot(5)
    await setStock(5)
    const sale = await createPosOrderService(userId, {
      storeId,
      branchId: centroId,
      items: [{ productId, variantId, quantity: 2, price: 100 }],
      payments: [{ method: 'CASH', amount: 200 }],
    })
    const adjustment = await report(lot.id, 'RENOVADO')

    // The lot isn't sold while under review (bloque 4), but a refund can still put units back into it
    const [line] = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })
    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(200),
      actorUserId: userId,
      items: [{ orderItemId: line.id, quantity: 2 }],
      returnToStock: true,
    })
    expect([await lotQuantity(lot.id), await stockAt()]).toEqual([5, 5])

    await approve(adjustment.id)

    const renewed = await prisma.productBatch.findFirstOrThrow({ where: { variantId, id: { not: lot.id } } })
    expect(renewed.quantity).toBe(5)
    expect(await stockAt()).toBe(5)
    expect(await lotMovements()).toHaveLength(0)
  })

  it('two approvals of the same report at once apply it once', async () => {
    const lot = await addLot(5)
    await setStock(5)
    const adjustment = await report(lot.id, 'RENOVADO')

    const results = await Promise.all([rejectionOf(approve(adjustment.id, { newQuantity: 8 })), rejectionOf(approve(adjustment.id, { newQuantity: 8 }))])

    expect(results.filter((r) => r === null)).toHaveLength(1)
    expect(results).toContain(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_APPROVED)
    expect(await prisma.productBatch.count({ where: { variantId } })).toBe(2)
    expect(await stockAt()).toBe(8)
  })

  it('never takes stock below 0 when the lots held more than stock', async () => {
    const lot = await addLot(5)
    await setStock(2)

    await approve((await report(lot.id, 'PERDIDA_TOTAL')).id)

    expect(await stockAt()).toBe(0)
    const [movement] = await lotMovements()
    expect(movement.quantityDelta).toBe(-2)
  })
})

describe('resolving a supplier claim', () => {
  it('a partial credit takes only the uncredited units', async () => {
    const lot = await addLot(10, centroId, { held: true })
    await setStock(12)

    await resolveBatchHoldService({ batchId: lot.id, storeId, isOwnerOrAdmin: true, creditedQuantity: 6, resolvedByUserId: userId })

    expect(await lotQuantity(lot.id)).toBe(6)
    expect(await stockAt()).toBe(8)
    const [movement] = await lotMovements()
    expect([movement.quantityDelta, reasonOf(movement), movement.createdByUserId]).toEqual([
      -4, BATCH_STOCK_MOVEMENT_REASONS.BATCH_PARTIAL_CREDIT, userId,
    ])
  })
})

describe('transferring lots', () => {
  it('moves the transferred units of stock, keeping what had no lot', async () => {
    await addLot(5)
    await setStock(7)

    await transferInventoryWithBatchesData({
      variantId, sourceBranchId: centroId, destinationBranchId: norteId, quantity: 3, productId, storeId, createdByUserId: userId,
    })

    expect(await stockAt()).toBe(4)
    expect(await stockAt(norteId)).toBe(3)
    const movements = await prisma.inventoryMovement.findMany({ where: { variantId } })
    expect(movements.map((m) => [m.type, m.branchId, m.quantityDelta]).sort()).toEqual(
      [['TRANSFER', centroId, -3], ['TRANSFER', norteId, 3]].sort(),
    )
  })

  it('rejects moving more than the source has in stock, even if its lots say more', async () => {
    await addLot(5)
    await setStock(2)

    const error = await rejectionOf(
      transferInventoryWithBatchesData({ variantId, sourceBranchId: centroId, destinationBranchId: norteId, quantity: 3, productId, storeId, createdByUserId: userId }),
    )
    expect(error).toBe(PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    expect(await stockAt()).toBe(2)
  })
})

describe('units returned without a lot record (M11)', () => {
  it('stay in stock when the next lot is created', async () => {
    await addLot(1)
    await setStock(3)
    const sale = await createPosOrderService(userId, {
      storeId,
      branchId: centroId,
      items: [{ productId, variantId, quantity: 2, price: 100 }],
      payments: [{ method: 'CASH', amount: 200 }],
    })
    const [line] = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })
    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(200),
      actorUserId: userId,
      items: [{ orderItemId: line.id, quantity: 2 }],
      returnToStock: true,
    })
    expect(await stockAt()).toBe(3)

    await createBatchService({ storeId, productId, variantId, branchId: centroId, quantity: 4, expiryDate: daysFromNow(30), receivedAt: new Date() })

    expect(await stockAt()).toBe(7)
  })
})

describe('undeclared stock check', () => {
  it('compares stock with what the lots add up to, per branch', async () => {
    expect(await hasUndeclaredStockData(productId)).toBe(false)

    await addLot(3)
    await setStock(3)
    expect(await hasUndeclaredStockData(productId)).toBe(false)

    await setStock(10)
    expect(await hasUndeclaredStockData(productId)).toBe(true)

    await setStock(3)
    await addLot(0, norteId)
    await setStock(5, norteId)
    expect(await hasUndeclaredStockData(productId)).toBe(true)

    await setStock(0, norteId)
    await addLot(4, norteId)
    expect(await hasUndeclaredStockData(productId)).toBe(true)
  })
})
