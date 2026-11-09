/**
 * adjustInventoryService / adjustInventoryData — "Ajustar stock" Integration Tests
 * (sales-full-audit-2026-10-28.md, C5; unified with dev's delta-based adjustInventoryAction)
 *
 * Units in or out of one branch at a time, under a row lock, with a required reason and an
 * optional note. Blocks lowering below what active storefront reservations hold, and never lets
 * two simultaneous decrements take the stock below zero.
 *
 * Against the real dev DB — the guarantees are row locks and an atomic conditional UPDATE.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { adjustInventoryService } from '@/features/products/services/adjust-inventory.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'adjust-inventory-test@example.com'
const OTHER_OWNER_EMAIL = 'adjust-inventory-other@example.com'

let userId: string
let storeId: string
let mainBranchId: string
let otherStoreBranchId: string
let productCount = 0

async function cleanup() {
  for (const email of [OWNER_EMAIL, OTHER_OWNER_EMAIL]) {
    const store = { owner: { email } }
    await prisma.inventoryMovement.deleteMany({ where: { branch: { store } } })
    await prisma.inventoryReservation.deleteMany({ where: { branch: { store } } })
    await prisma.order.deleteMany({ where: { store } })
    await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
    await prisma.productVariant.deleteMany({ where: { product: { store } } })
    await prisma.product.deleteMany({ where: { store } })
    await prisma.branch.deleteMany({ where: { store } })
    await prisma.store.deleteMany({ where: store })
    await prisma.user.deleteMany({ where: { email } })
  }
}

/** A simple product whose only variant has the given stock at the main branch (0 = no row). */
async function createProduct(quantity: number, options: { tracksExpiry?: boolean; trackInventory?: boolean } = {}) {
  productCount += 1
  const product = await prisma.product.create({
    data: {
      name: `Producto ${productCount}`,
      slug: `adjust-inventory-${productCount}`,
      storeId,
      status: 'ACTIVE',
      tracksExpiry: options.tracksExpiry ?? false,
      trackInventory: options.trackInventory ?? true,
    },
  })
  const variant = await prisma.productVariant.create({
    data: { sku: `ADJUST-INV-${productCount}`, price: 1000, productId: product.id, storeId: product.storeId },
  })
  if (quantity > 0) {
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId: mainBranchId, quantity } })
  }
  return { productId: product.id, variantId: variant.id }
}

async function stockAt(variantId: string): Promise<number> {
  const row = await prisma.variantInventory.findUnique({
    where: { variantId_branchId: { variantId, branchId: mainBranchId } },
    select: { quantity: true },
  })
  return row?.quantity ?? 0
}

/**
 * The error a promise rejects with (null if it resolves). Used instead of `expect(promise).rejects`:
 * with Bun 1.2.2 + Prisma 7 a service that queries the DB inside `.rejects` never gets its query
 * results back (the server answers, the client stalls) — awaiting it in a try/catch works.
 */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

/** An active storefront reservation of `quantity` units — needs an order to hang from. */
async function reserve(variantId: string, branchId: string, quantity: number) {
  const order = await prisma.order.create({
    data: {
      storeId,
      branchId,
      channel: 'STOREFRONT',
      saleNumber: 2000 + productCount * 10 + quantity,
      subtotal: new Prisma.Decimal(0),
      total: new Prisma.Decimal(0),
    },
  })
  await prisma.inventoryReservation.create({ data: { orderId: order.id, branchId, variantId, quantity } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'adjust-inventory', supabaseId: 'adjust-inventory' } })
  const store = await prisma.store.create({ data: { name: 'Adjust Inventory', subdomain: 'adjust-inventory-test', ownerId: user.id } })
  const main = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })

  const other = await prisma.user.create({ data: { email: OTHER_OWNER_EMAIL, username: 'adjust-inventory-other', supabaseId: 'adjust-inventory-other' } })
  const otherStore = await prisma.store.create({ data: { name: 'Otra', subdomain: 'adjust-inventory-other', ownerId: other.id } })
  const otherBranch = await prisma.branch.create({ data: { name: 'Ajena', storeId: otherStore.id, isMain: true } })

  userId = user.id
  storeId = store.id
  mainBranchId = main.id
  otherStoreBranchId = otherBranch.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  productCount += 1
})

describe('adjustInventoryService — "Ajustar stock"', () => {
  it('adds and takes out units, creating the row when it does not exist yet', async () => {
    const { variantId } = await createProduct(0)

    const added = await adjustInventoryService({ variantId, branchId: mainBranchId, delta: 5, reason: 'STOCK_RECEIVED' }, storeId, userId)
    expect(added.quantity).toBe(5)

    const taken = await adjustInventoryService({ variantId, branchId: mainBranchId, delta: -2, reason: 'DAMAGE_OR_LOSS', note: 'Se rompieron' }, storeId, userId)
    expect(taken.quantity).toBe(3)

    expect(await stockAt(variantId)).toBe(3)
    const movements = await prisma.inventoryMovement.findMany({ where: { variantId }, orderBy: { quantityDelta: 'desc' } })
    expect(movements.map((m) => m.quantityDelta)).toEqual([5, -2])
    expect(movements.every((m) => m.type === 'MANUAL_ADJUSTMENT' && m.createdByUserId === userId)).toBe(true)
    expect(movements[0].metadata).toMatchObject({ reason: 'STOCK_RECEIVED', note: null, previousQuantity: 0, newQuantity: 5 })
    expect(movements[1].metadata).toMatchObject({ reason: 'DAMAGE_OR_LOSS', note: 'Se rompieron', previousQuantity: 5, newQuantity: 3 })
  })

  it('rejects taking out more units than there are, and writes nothing', async () => {
    const { variantId } = await createProduct(5)

    const error = await rejectionOf(adjustInventoryService({ variantId, branchId: mainBranchId, delta: -6, reason: 'COUNT_CORRECTION' }, storeId, userId))

    expect(error).toBe(PRODUCT_ERROR_MESSAGES.ADJUST_INSUFFICIENT_STOCK)
    expect(await stockAt(variantId)).toBe(5)
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(0)
  })

  it('lets only one of two simultaneous decrements that together exceed the stock through', async () => {
    const { variantId } = await createProduct(5)
    const takeOut = (delta: number) => adjustInventoryService({ variantId, branchId: mainBranchId, delta, reason: 'COUNT_CORRECTION' }, storeId, userId)

    const results = await Promise.allSettled([takeOut(-4), takeOut(-4)])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(await stockAt(variantId)).toBe(1)
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(1)
  })

  it('blocks lowering stock under what storefront orders hold, but allows raising', async () => {
    const { variantId } = await createProduct(5)
    await reserve(variantId, mainBranchId, 3)

    const error = await rejectionOf(
      adjustInventoryService({ variantId, branchId: mainBranchId, delta: -3, reason: 'DAMAGE_OR_LOSS' }, storeId, userId)
    )
    expect(error).toBe(PRODUCT_ERROR_MESSAGES.STOCK_BELOW_RESERVED)
    expect(await stockAt(variantId)).toBe(5)

    // Exactly down to the reserved floor is allowed
    await adjustInventoryService({ variantId, branchId: mainBranchId, delta: -2, reason: 'DAMAGE_OR_LOSS' }, storeId, userId)
    expect(await stockAt(variantId)).toBe(3)

    await adjustInventoryService({ variantId, branchId: mainBranchId, delta: 10, reason: 'STOCK_RECEIVED' }, storeId, userId)
    expect(await stockAt(variantId)).toBe(13)
  })

  it('rejects products that track expiry, unlimited stock and branches of another store', async () => {
    const expiry = await createProduct(5, { tracksExpiry: true })
    expect(
      await rejectionOf(adjustInventoryService({ variantId: expiry.variantId, branchId: mainBranchId, delta: 1, reason: 'OTHER' }, storeId, userId))
    ).toBe(PRODUCT_ERROR_MESSAGES.STOCK_MANAGED_BY_EXPIRY)

    const unlimited = await createProduct(0, { trackInventory: false })
    expect(
      await rejectionOf(adjustInventoryService({ variantId: unlimited.variantId, branchId: mainBranchId, delta: 1, reason: 'OTHER' }, storeId, userId))
    ).toBe(PRODUCT_ERROR_MESSAGES.STOCK_NOT_TRACKED)

    const regular = await createProduct(5)
    expect(
      await rejectionOf(adjustInventoryService({ variantId: regular.variantId, branchId: otherStoreBranchId, delta: 1, reason: 'OTHER' }, storeId, userId))
    ).toBe(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    expect(await stockAt(regular.variantId)).toBe(5)
  })

  it('accepts a null userId (Navi, the AI assistant)', async () => {
    const { variantId } = await createProduct(5)

    await adjustInventoryService({ variantId, branchId: mainBranchId, delta: 2, reason: 'COUNT_CORRECTION', note: 'Navi' }, storeId, null)

    expect(await stockAt(variantId)).toBe(7)
    const movement = await prisma.inventoryMovement.findFirstOrThrow({ where: { variantId } })
    expect(movement.createdByUserId).toBeNull()
  })
})
