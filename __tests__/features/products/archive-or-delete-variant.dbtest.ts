/**
 * Removing a variant with batches — DB tests
 * (sales-full-audit-2026-10-28.md, bajo de Lotes "Borrar una variante sin
 * ventas deja lotes huérfanos"; plan:
 * agent-os/audits/sales-bajo-variant-delete-orphan-lots.md)
 *
 * `ProductBatch.variant` is `onDelete: SetNull`: deleting a variant with no
 * sales used to leave its batches with units and no variant (still in Expiry
 * and its alerts, impossible to sell). Now a batch with units, a supplier claim
 * or a PENDING report blocks both removing paths (delete and archive), and a
 * real delete takes the empty batches with it.
 *
 * Writes real rows: only via `bun run test:db` with TEST_DATABASE_URL pointing
 * at a throwaway database (agent-os/test-database.md). Never against `.env`.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { updateFullProductData } from '@/features/products/data/update-full-product.data'
import { deleteVariantService } from '@/features/products/services/delete-variant.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'variant-delete-orphan-lots-test@example.com'

let userId: string
let storeId: string
let branchId: string
let productCount = 0

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store } }
  await prisma.batchConsumption.deleteMany({ where: { batch: { store } } })
  await prisma.inventoryReservation.deleteMany({ where: { branch: { store } } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store } } })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { store } } })
  await prisma.productBatch.deleteMany({ where: { store } })
  await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
  await prisma.productVariant.deleteMany({ where: { product: { store } } })
  await prisma.product.deleteMany({ where: { store } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store } } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** Awaits a call and returns its error message, or null. Never use expect().rejects here. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

/** A product tracking expiry with two variants (A and B), 5 units each, and one batch of 5 on B. */
async function createProductWithBatchOnB() {
  productCount += 1
  const product = await prisma.product.create({
    data: { name: `Producto ${productCount}`, slug: `vdol-${productCount}`, storeId, status: 'ACTIVE', tracksExpiry: true },
  })
  const [a, b] = await Promise.all(
    ['A', 'B'].map((suffix) =>
      prisma.productVariant.create({ data: { sku: `VDOL-${productCount}-${suffix}`, price: 1000, productId: product.id, storeId: product.storeId } }),
    ),
  )
  for (const variant of [a, b]) {
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId, quantity: 5 } })
  }
  const batch = await prisma.productBatch.create({
    data: {
      storeId,
      productId: product.id,
      variantId: b.id,
      branchId,
      quantity: 5,
      expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      receivedAt: new Date(),
    },
  })
  return { productId: product.id, a, b, batchId: batch.id }
}

/** What an approved "Error de carga" leaves behind: the batch at 0 and the closed report. */
async function writeOffBatch(batchId: string) {
  await prisma.productBatch.updateMany({ where: { id: batchId, storeId }, data: { quantity: 0 } })
  await prisma.batchAdjustment.create({
    data: {
      batchId,
      type: 'CARGA_ERRONEA',
      status: 'APPROVED',
      reportedById: userId,
      approvedById: userId,
      approvedAt: new Date(),
      reason: 'test',
    },
  })
}

async function sellOne(productId: string, variantId: string) {
  await createPosOrderService(userId, {
    storeId,
    branchId,
    items: [{ productId, variantId, quantity: 1, price: 1000 }],
    checkoutMode: 'PAID',
    payments: [{ method: 'CASH', amount: 1000 }],
  })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'vdol-test', supabaseId: 'vdol-test' } })
  const store = await prisma.store.create({ data: { name: 'Variant orphan lots', subdomain: 'vdol-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  userId = user.id
  storeId = store.id
  branchId = branch.id
})

afterAll(async () => {
  await cleanup()
})

describe('removing a variant with no sales', () => {
  it('is blocked while a batch has units; nothing changes', async () => {
    const { b, batchId } = await createProductWithBatchOnB()

    expect(await rejectionOf(deleteVariantService(b.id, storeId))).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES)

    expect(await prisma.productVariant.findUnique({ where: { id: b.id } })).not.toBeNull()
    expect((await prisma.variantInventory.findFirst({ where: { variantId: b.id, branchId } }))?.quantity).toBe(5)
    const batch = await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })
    expect(batch.variantId).toBe(b.id)
    expect(batch.quantity).toBe(5)
  })

  it('once the batch is written off, deletes the variant and its empty batches, leaving no orphan', async () => {
    const { productId, b, batchId } = await createProductWithBatchOnB()
    await writeOffBatch(batchId)

    const result = await deleteVariantService(b.id, storeId)

    expect(result).toEqual({ convertedToSimple: false, archived: false })
    expect(await prisma.productVariant.findUnique({ where: { id: b.id } })).toBeNull()
    expect(await prisma.productBatch.count({ where: { productId, variantId: null } })).toBe(0)
    expect(await prisma.productBatch.findUnique({ where: { id: batchId } })).toBeNull()
    expect(await prisma.batchAdjustment.count({ where: { batchId } })).toBe(0)
  })

  it('is blocked by a supplier claim waiting for credit, even at 0 units', async () => {
    const { b, batchId } = await createProductWithBatchOnB()
    await prisma.productBatch.updateMany({ where: { id: batchId, storeId }, data: { quantity: 0, holdStatus: 'PENDING_CREDIT' } })

    expect(await rejectionOf(deleteVariantService(b.id, storeId))).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES)
    expect(await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).toMatchObject({ variantId: b.id })
  })

  it('is blocked by a PENDING report, even at 0 units', async () => {
    const { b, batchId } = await createProductWithBatchOnB()
    await prisma.productBatch.updateMany({ where: { id: batchId, storeId }, data: { quantity: 0 } })
    await prisma.batchAdjustment.create({
      data: { batchId, type: 'PERDIDA_TOTAL', status: 'PENDING', reportedById: userId, reason: 'test' },
    })

    expect(await rejectionOf(deleteVariantService(b.id, storeId))).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES)
    expect(await prisma.productVariant.findUnique({ where: { id: b.id } })).not.toBeNull()
  })

  it('is blocked the same way when the variant is removed from the edit form; nothing changes', async () => {
    const { productId, a, b, batchId } = await createProductWithBatchOnB()
    const before = await prisma.product.findUniqueOrThrow({ where: { id: productId } })

    const error = await rejectionOf(
      updateFullProductData(productId, { basicInfo: { name: 'Renombrado' }, variants: [{ id: a.id, sku: a.sku, price: 1000 }] }, userId),
    )

    expect(error).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES)
    expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).name).toBe(before.name)
    expect(await prisma.productVariant.findUnique({ where: { id: b.id } })).not.toBeNull()
    expect((await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).quantity).toBe(5)
  })
})

describe('removing a variant with sales (archive)', () => {
  it('is blocked while a batch has units; once at 0 it archives and the batch keeps its variant', async () => {
    const { productId, b, batchId } = await createProductWithBatchOnB()
    await sellOne(productId, b.id)

    expect(await rejectionOf(deleteVariantService(b.id, storeId))).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES)
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: b.id } })).deletedAt).toBeNull()

    await prisma.productBatch.updateMany({ where: { id: batchId, storeId }, data: { quantity: 0 } })
    const result = await deleteVariantService(b.id, storeId)

    expect(result).toEqual({ convertedToSimple: false, archived: true })
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: b.id } })).deletedAt).not.toBeNull()
    expect((await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).variantId).toBe(b.id)
  })
})
