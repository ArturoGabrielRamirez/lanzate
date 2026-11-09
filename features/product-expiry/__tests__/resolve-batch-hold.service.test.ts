/**
 * Resolving a supplier claim — Integration Tests
 * (docs/inventory-batches-expiry.md hallazgos 1 y 2; sales-full-audit-2026-10-28.md, A10)
 *
 * - Only a lot on PENDING_CREDIT hold can be resolved: otherwise it would be a
 *   side door to take units out of a healthy lot without report → approve.
 * - The hold is re-checked under the stock lock, so two resolutions at once
 *   apply once.
 * - A partial credit takes the uncredited units out of the lot and out of
 *   stock by that difference (not a reset to SUM(lots)), with a movement.
 *
 * Replaces the old mock test, which asserted the SUM(lots) resync this
 * service no longer does and never ran under bun (it used vi.mock).
 * Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { BATCH_STOCK_MOVEMENT_REASONS } from '@/features/product-expiry/constants'
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { resolveBatchHoldService } from '@/features/product-expiry/services/resolve-batch-hold.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'resolve-batch-hold-test@example.com'

let userId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  await prisma.productBatch.deleteMany({ where: { store: owner } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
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

/** One lot of `quantity` units; stock set to `stock` (defaults to the lot). */
async function setLot(quantity: number, { held = true, stock = quantity }: { held?: boolean; stock?: number } = {}) {
  const lot = await prisma.productBatch.create({
    data: {
      storeId,
      productId,
      variantId,
      branchId,
      quantity,
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      receivedAt: new Date(),
      holdStatus: held ? 'PENDING_CREDIT' : null,
    },
  })
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity: stock },
    update: { quantity: stock },
  })
  return lot
}

function resolve(batchId: string, creditedQuantity: number | null = null) {
  return resolveBatchHoldService({ batchId, storeId, isOwnerOrAdmin: true, creditedQuantity, resolvedByUserId: userId })
}

async function state(batchId: string) {
  const [lot, row, movements] = await Promise.all([
    prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } }),
    prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } }),
    prisma.inventoryMovement.findMany({ where: { variantId } }),
  ])
  return { lot: lot.quantity, hold: lot.holdStatus, stock: row?.quantity ?? 0, movements }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'resolve-batch-hold', supabaseId: 'resolve-batch-hold' } })
  const store = await prisma.store.create({ data: { name: 'Reclamos', subdomain: 'resolve-batch-hold-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-resolve-batch-hold', storeId: store.id, tracksExpiry: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'RBH-YOGUR', price: 100, productId: product.id, storeId: product.storeId } })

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
  await prisma.productBatch.deleteMany({ where: { variantId } })
  await prisma.inventoryMovement.deleteMany({ where: { variantId } })
  await prisma.variantInventory.deleteMany({ where: { variantId } })
})

describe('only a lot on hold can be resolved', () => {
  it('a lot without a hold is rejected and nothing changes', async () => {
    const lot = await setLot(10, { held: false })

    expect(await rejectionOf(resolve(lot.id, 4))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_ON_HOLD)
    expect(await state(lot.id)).toEqual({ lot: 10, hold: null, stock: 10, movements: [] })
  })

  it('a lot of another store is not found', async () => {
    const lot = await setLot(10)
    const error = await rejectionOf(resolveBatchHoldService({ batchId: lot.id, storeId: 'otra-tienda', isOwnerOrAdmin: true, creditedQuantity: 4 }))
    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND)
  })

  it('crediting more than the lot has is rejected', async () => {
    const lot = await setLot(10)
    expect(await rejectionOf(resolve(lot.id, 11))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.CREDITED_QUANTITY_EXCEEDS_BATCH)
    expect((await state(lot.id)).hold).toBe('PENDING_CREDIT')
  })

  it('two resolutions at once apply once', async () => {
    const lot = await setLot(10)

    const results = await Promise.all([rejectionOf(resolve(lot.id, 6)), rejectionOf(resolve(lot.id, 6))])

    expect(results.filter((r) => r === null)).toHaveLength(1)
    expect(results).toContain(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_ON_HOLD)
    const after = await state(lot.id)
    expect([after.lot, after.stock, after.movements.length]).toEqual([6, 6, 1])
  })
})

describe('resolving', () => {
  it('a full credit clears the hold and leaves lot and stock as they were', async () => {
    const lot = await setLot(10)

    await resolve(lot.id)

    expect(await state(lot.id)).toEqual({ lot: 10, hold: null, stock: 10, movements: [] })
  })

  it('a partial credit takes only the uncredited units, keeping stock that had no lot', async () => {
    const lot = await setLot(10, { stock: 12 })

    await resolve(lot.id, 6)

    const after = await state(lot.id)
    expect([after.lot, after.hold, after.stock]).toEqual([6, null, 8])
    expect(after.movements.map((m) => [m.type, m.quantityDelta, m.createdByUserId, (m.metadata as { reason: string }).reason])).toEqual([
      ['MANUAL_ADJUSTMENT', -4, userId, BATCH_STOCK_MOVEMENT_REASONS.BATCH_PARTIAL_CREDIT],
    ])
  })
})
