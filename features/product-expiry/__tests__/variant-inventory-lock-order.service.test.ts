/**
 * Lot changes and sales on the same variant × branch serialize — Integration Tests
 * (docs/inventory-batches-expiry.md hallazgo 2; sales-full-audit-2026-10-28.md, A10)
 *
 * Every lot change locks the variant_inventory row FOR UPDATE before reading
 * the lot it changes (lockBatchStockRowData), the same lock a sale takes
 * (deductOrderStockData). Then it moves stock by the lot's difference. So a
 * lot change and a sale running at the same time apply one after the other,
 * in whichever order: stock and SUM(lots) always end up equal, and nothing a
 * sale took comes back.
 *
 * Replaces the old mock test of call order (lock before SUM(lots) resync),
 * which described code that no longer exists and never ran under bun
 * (it used vi.mock). Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service'
import { createBatchService } from '@/features/product-expiry/services/create-batch.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'lot-lock-order-test@example.com'

let userId: string
let storeId: string
let branchId: string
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

/** Lots written straight to the DB; stock set to their sum (the invariant). */
async function setLots(lots: Array<{ quantity: number; expiresInDays: number }>) {
  const created = []
  for (const lot of lots) {
    created.push(
      await prisma.productBatch.create({
        data: { storeId, productId, variantId, branchId, quantity: lot.quantity, expiryDate: daysFromNow(lot.expiresInDays), receivedAt: daysFromNow(-5) },
      }),
    )
  }
  const quantity = lots.reduce((sum, lot) => sum + lot.quantity, 0)
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
  return created
}

async function stockAndLots() {
  const [row, lots] = await Promise.all([
    prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } }),
    prisma.productBatch.aggregate({ where: { variantId, branchId, quantity: { gt: 0 } }, _sum: { quantity: true } }),
  ])
  return { stock: row?.quantity ?? 0, lots: lots._sum.quantity ?? 0 }
}

function sell(quantity: number) {
  return createPosOrderService(userId, {
    storeId,
    branchId,
    items: [{ productId, variantId, quantity, price: 100 }],
    payments: [{ method: 'CASH', amount: quantity * 100 }],
  })
}

async function report(batchId: string, type: 'PERDIDA_TOTAL' | 'RECLAMO_PROVEEDOR' | 'CORRECCION_CANTIDAD') {
  return prisma.batchAdjustment.create({ data: { batchId, type, reason: 'Prueba de candado', reportedById: userId } })
}

function approve(adjustmentId: string, extra: { newQuantity?: number | null } = {}) {
  return approveBatchAdjustmentService({ adjustmentId, approvedById: userId, isOwnerOrAdmin: true, storeId, ...extra })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'lot-lock-order', supabaseId: 'lot-lock-order' } })
  const store = await prisma.store.create({ data: { name: 'Candado lotes', subdomain: 'lot-lock-order-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-lot-lock-order', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'LLO-YOGUR', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })

  userId = user.id
  storeId = store.id
  branchId = branch.id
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

describe('a lot change and a sale at the same time', () => {
  it('creating a lot while selling: both land, stock equals the lots', async () => {
    await setLots([{ quantity: 5, expiresInDays: 10 }])

    await Promise.all([
      createBatchService({ storeId, productId, variantId, branchId, quantity: 4, expiryDate: daysFromNow(20), receivedAt: new Date() }),
      sell(2),
    ])

    expect(await stockAndLots()).toEqual({ stock: 7, lots: 7 })
  })

  it('approving a total loss while selling from the same lots: stock equals the lots in either order', async () => {
    const [soon] = await setLots([{ quantity: 3, expiresInDays: 5 }, { quantity: 5, expiresInDays: 20 }])
    const adjustment = await report(soon.id, 'PERDIDA_TOTAL')

    await Promise.all([approve(adjustment.id), sell(2)])

    // Either order: the soon lot has a pending total loss, so it isn't sold (M13, lot-under-review.ts) and the
    // sale takes 2 of the later lot; the loss empties the soon one → 3 left. (5 was the sale-first result before M13.)
    const { stock, lots } = await stockAndLots()
    expect(stock).toBe(lots)
    expect([3, 5]).toContain(stock)
  })

  it('approving a correction while selling: the correction sets the lot, stock follows by the difference', async () => {
    const [lot] = await setLots([{ quantity: 6, expiresInDays: 10 }])
    const adjustment = await report(lot.id, 'CORRECCION_CANTIDAD')

    await Promise.all([approve(adjustment.id, { newQuantity: 4 }), sell(1)])

    const { stock, lots } = await stockAndLots()
    expect(stock).toBe(lots)
  })
})

describe('approvals that do not move stock', () => {
  it('a correction without the corrected quantity is rejected and changes nothing', async () => {
    const [lot] = await setLots([{ quantity: 6, expiresInDays: 10 }])
    const adjustment = await report(lot.id, 'CORRECCION_CANTIDAD')

    expect(await rejectionOf(approve(adjustment.id, { newQuantity: null }))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.CORRECTED_QUANTITY_REQUIRED)
    expect(await stockAndLots()).toEqual({ stock: 6, lots: 6 })
    expect((await prisma.batchAdjustment.findUniqueOrThrow({ where: { id: adjustment.id } })).status).toBe('PENDING')
  })

  it('a supplier claim puts the lot on hold without touching stock or the history', async () => {
    const [lot] = await setLots([{ quantity: 6, expiresInDays: 10 }])

    await approve((await report(lot.id, 'RECLAMO_PROVEEDOR')).id)

    expect((await prisma.productBatch.findUniqueOrThrow({ where: { id: lot.id } })).holdStatus).toBe('PENDING_CREDIT')
    expect(await stockAndLots()).toEqual({ stock: 6, lots: 6 })
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(0)
  })
})
