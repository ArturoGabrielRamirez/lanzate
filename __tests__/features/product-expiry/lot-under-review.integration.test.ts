/**
 * A reported lot isn't sold while under review, and a report can be rejected
 * or withdrawn — Integration Tests (sales-full-audit-2026-10-28.md, M13 —
 * bloque 4 de lotes)
 *
 * - A pending report of total loss, entry error, supplier claim or renewal
 *   stops the lot's sales, online reservations and transfers until it is
 *   approved or rejected; a quantity correction doesn't.
 * - Reporting takes the lot out of sale, so units apartadas can't be in it (A8).
 * - Two reports of the same lot at once leave one.
 * - Rejecting (approver, reason required) or withdrawing (the reporter) closes
 *   it without applying it: the lot can be sold again and reported again; a
 *   rejected report can't be approved.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service'
import { rejectBatchAdjustmentService } from '@/features/product-expiry/services/reject-batch-adjustment.service'
import { reportBatchForReviewService } from '@/features/product-expiry/services/report-batch-for-review.service'
import { updateBatchAdjustmentReportService } from '@/features/product-expiry/services/update-batch-adjustment-report.service'
import { transferInventoryWithBatchesData } from '@/features/products/data/transfer-inventory.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getStockAvailabilityBatchData } from '@/features/sales/data/get-stock-availability-batch.data'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'lot-under-review-test@example.com'
const OTHER_EMAIL = 'lot-under-review-other@example.com'

type BlockingType = 'PERDIDA_TOTAL' | 'CARGA_ERRONEA' | 'RECLAMO_PROVEEDOR' | 'RENOVADO' | 'CORRECCION_CANTIDAD'

let userId: string
let otherUserId: string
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
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, OTHER_EMAIL] } } })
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

/** Lots at Centro, A expiring first; stock set to their sum. */
async function setLots(a: number, b: number) {
  const lotA = await prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId: centroId, quantity: a, expiryDate: daysFromNow(5), receivedAt: daysFromNow(-5) },
  })
  const lotB = await prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId: centroId, quantity: b, expiryDate: daysFromNow(20), receivedAt: daysFromNow(-5) },
  })
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId: centroId } },
    create: { variantId, branchId: centroId, quantity: a + b },
    update: { quantity: a + b },
  })
  return { lotA, lotB }
}

async function lotQuantity(batchId: string) {
  return (await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).quantity
}

function report(batchId: string, type: BlockingType, reportedById = userId) {
  return reportBatchForReviewService({ batchId, storeId, type, reportedById, reason: 'Prueba de revisión', isOwnerOrHasManageStock: true })
}

function sell(quantity: number) {
  return createPosOrderService(userId, {
    storeId,
    branchId: centroId,
    items: [{ productId, variantId, quantity, price: 100 }],
    payments: [{ method: 'CASH', amount: quantity * 100 }],
  })
}

function reserveOnline(quantity: number) {
  return createStorefrontOrderService(null, {
    storeId,
    branchId: centroId,
    items: [{ productId, variantId, quantity }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
  })
}

function reject(adjustmentId: string, reason: string | null, by = userId, isOwnerOrAdmin = true) {
  return rejectBatchAdjustmentService({ adjustmentId, storeId, userId: by, mode: 'REJECT', isOwnerOrAdmin, reason })
}

function withdraw(adjustmentId: string, by: string) {
  return rejectBatchAdjustmentService({ adjustmentId, storeId, userId: by, mode: 'WITHDRAW', isOwnerOrAdmin: false, reason: null })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'lot-under-review', supabaseId: 'lot-under-review' } })
  const other = await prisma.user.create({ data: { email: OTHER_EMAIL, username: 'lot-under-review-other', supabaseId: 'lot-under-review-other' } })
  const store = await prisma.store.create({ data: { name: 'En revisión', subdomain: 'lot-under-review-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }] })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-lot-under-review', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'LUR-YOGUR', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })

  userId = user.id
  otherUserId = other.id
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
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
  await prisma.batchConsumption.deleteMany({ where: { variantId } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { variantId } } })
  await prisma.productBatch.deleteMany({ where: { variantId } })
  await prisma.inventoryMovement.deleteMany({ where: { variantId } })
  await prisma.variantInventory.deleteMany({ where: { variantId } })
})

describe('a lot under review', () => {
  it('is not sold: the sale skips it and the POS counts it out', async () => {
    const { lotA, lotB } = await setLots(3, 2)
    await report(lotA.id, 'PERDIDA_TOTAL')

    expect((await getStockAvailabilityBatchData([variantId], centroId))[variantId].available).toBe(2)
    expect(await rejectionOf(sell(3))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)

    await sell(2)
    expect([await lotQuantity(lotA.id), await lotQuantity(lotB.id)]).toEqual([3, 0])
  })

  it('is not given to an online order nor transferred', async () => {
    const { lotA } = await setLots(3, 2)
    await report(lotA.id, 'RECLAMO_PROVEEDOR')

    expect(await rejectionOf(reserveOnline(3))).not.toBeNull()
    expect(
      await rejectionOf(
        transferInventoryWithBatchesData({ variantId, sourceBranchId: centroId, destinationBranchId: norteId, quantity: 3, productId, storeId, createdByUserId: userId }),
      ),
    ).not.toBeNull()
    expect(await lotQuantity(lotA.id)).toBe(3)
  })

  it('a quantity correction report does not stop sales', async () => {
    const { lotA } = await setLots(3, 0)
    await report(lotA.id, 'CORRECCION_CANTIDAD')

    await sell(2)
    expect(await lotQuantity(lotA.id)).toBe(1)
  })
})

describe('reporting', () => {
  it('a report that would take units apartadas is rejected and not created', async () => {
    const { lotA } = await setLots(3, 2)
    await reserveOnline(3)

    expect(await rejectionOf(report(lotA.id, 'PERDIDA_TOTAL'))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    expect(await prisma.batchAdjustment.count({ where: { batchId: lotA.id } })).toBe(0)
  })

  it('editing a correction into a loss follows the same rule', async () => {
    const { lotA } = await setLots(3, 2)
    const adjustment = await report(lotA.id, 'CORRECCION_CANTIDAD')
    await reserveOnline(3)

    const error = await rejectionOf(
      updateBatchAdjustmentReportService({ adjustmentId: adjustment.id, storeId, type: 'PERDIDA_TOTAL', reason: 'Se rompió', isOwnerOrHasManageStock: true }),
    )
    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE)
    expect((await prisma.batchAdjustment.findUniqueOrThrow({ where: { id: adjustment.id } })).type).toBe('CORRECCION_CANTIDAD')
  })

  it('two reports of the same lot at once leave one', async () => {
    const { lotA } = await setLots(3, 2)

    const results = await Promise.all([rejectionOf(report(lotA.id, 'PERDIDA_TOTAL')), rejectionOf(report(lotA.id, 'CARGA_ERRONEA'))])

    expect(results.filter((r) => r === null)).toHaveLength(1)
    expect(results).toContain(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_REPORTED)
    expect(await prisma.batchAdjustment.count({ where: { batchId: lotA.id } })).toBe(1)
  })

  it('approving the loss of a lot under review is not counted twice against what is apartado', async () => {
    const { lotA } = await setLots(3, 2)
    const adjustment = await report(lotA.id, 'PERDIDA_TOTAL')
    await reserveOnline(2)

    expect(await rejectionOf(approveBatchAdjustmentService({ adjustmentId: adjustment.id, approvedById: userId, isOwnerOrAdmin: true, storeId }))).toBeNull()
    expect(await lotQuantity(lotA.id)).toBe(0)
  })
})

describe('rejecting and withdrawing', () => {
  it('rejecting needs an approver and a reason, closes the report and frees the lot', async () => {
    const { lotA } = await setLots(3, 0)
    const adjustment = await report(lotA.id, 'PERDIDA_TOTAL', otherUserId)

    expect(await rejectionOf(reject(adjustment.id, '  '))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.REJECTION_REASON_REQUIRED)
    expect(await rejectionOf(reject(adjustment.id, 'No', otherUserId, false))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED)

    const rejected = await reject(adjustment.id, ' El lote está bien ')
    expect([rejected.status, rejected.rejectedById, rejected.rejectionReason]).toEqual(['REJECTED', userId, 'El lote está bien'])
    expect(rejected.rejectedAt).toBeInstanceOf(Date)

    await sell(2)
    expect(await lotQuantity(lotA.id)).toBe(1)
    expect(await prisma.inventoryMovement.count({ where: { variantId, type: 'MANUAL_ADJUSTMENT' } })).toBe(0)
  })

  it('a rejected report can not be approved, and the lot can be reported again', async () => {
    const { lotA } = await setLots(3, 0)
    const adjustment = await report(lotA.id, 'PERDIDA_TOTAL')
    await reject(adjustment.id, 'Era otro lote')

    const approve = await rejectionOf(approveBatchAdjustmentService({ adjustmentId: adjustment.id, approvedById: userId, isOwnerOrAdmin: true, storeId }))
    expect(approve).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.REPORT_ALREADY_REJECTED)
    expect(await rejectionOf(reject(adjustment.id, 'Otra vez'))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.REPORT_ALREADY_REJECTED)
    expect(await lotQuantity(lotA.id)).toBe(3)

    expect(await rejectionOf(report(lotA.id, 'CARGA_ERRONEA'))).toBeNull()
  })

  it('only the reporter can withdraw, without a reason', async () => {
    const { lotA } = await setLots(3, 0)
    const adjustment = await report(lotA.id, 'RECLAMO_PROVEEDOR', otherUserId)

    expect(await rejectionOf(withdraw(adjustment.id, userId))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.REPORT_NOT_YOURS)

    const withdrawn = await withdraw(adjustment.id, otherUserId)
    expect([withdrawn.status, withdrawn.rejectedById, withdrawn.rejectionReason]).toEqual(['REJECTED', otherUserId, null])
    expect((await getStockAvailabilityBatchData([variantId], centroId))[variantId].available).toBe(3)
  })

  it('a reject and an approve at the same time apply only one', async () => {
    const { lotA } = await setLots(3, 0)
    const adjustment = await report(lotA.id, 'PERDIDA_TOTAL')

    const results = await Promise.all([
      rejectionOf(reject(adjustment.id, 'No va')),
      rejectionOf(approveBatchAdjustmentService({ adjustmentId: adjustment.id, approvedById: userId, isOwnerOrAdmin: true, storeId })),
    ])

    expect(results.filter((r) => r === null)).toHaveLength(1)
    const final = await prisma.batchAdjustment.findUniqueOrThrow({ where: { id: adjustment.id } })
    expect(await lotQuantity(lotA.id)).toBe(final.status === 'APPROVED' ? 0 : 3)
  })
})
