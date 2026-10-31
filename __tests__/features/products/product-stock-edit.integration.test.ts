/**
 * Product stock is never rewritten by an edit — Integration Tests
 * (sales-full-audit-2026-10-28.md, C5)
 *
 * Before: saving "Editar producto" deleted every branch's stock row and wrote
 * the form's number (pre-filled with the total of all branches) into the main
 * branch, and a changed SKU on a simple product created a new variant. Now
 * stock changes only through "Ajustar stock" (adjustVariantStockService), which
 * checks what the user saw, the reservation floor, and writes history.
 *
 * Against the real dev DB — the adjustment's guarantees are row locks.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { getVariantStockOverviewData } from '@/features/products/data/get-variant-stock-overview.data'
import { updateFullProductData } from '@/features/products/data/update-full-product.data'
import { adjustVariantStockService } from '@/features/products/services/adjust-variant-stock.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'product-stock-edit-test@example.com'
const OTHER_OWNER_EMAIL = 'product-stock-edit-other@example.com'

let userId: string
let storeId: string
let mainBranchId: string
let northBranchId: string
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

/** A simple product whose only variant has the given stock per branch (null = no row). */
async function createProduct(stock: Record<string, number>, options: { tracksExpiry?: boolean; trackInventory?: boolean } = {}) {
  productCount += 1
  const product = await prisma.product.create({
    data: {
      name: `Producto ${productCount}`,
      slug: `stock-edit-${productCount}`,
      storeId,
      status: 'ACTIVE',
      tracksExpiry: options.tracksExpiry ?? false,
      trackInventory: options.trackInventory ?? true,
    },
  })
  const variant = await prisma.productVariant.create({
    data: { sku: `STOCK-EDIT-${productCount}`, price: 1000, productId: product.id },
  })
  for (const [branchId, quantity] of Object.entries(stock)) {
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId, quantity } })
  }
  return { productId: product.id, variantId: variant.id, sku: variant.sku }
}

async function stockByBranch(variantId: string) {
  const rows = await prisma.variantInventory.findMany({ where: { variantId }, select: { branchId: true, quantity: true } })
  return Object.fromEntries(rows.map((r) => [r.branchId, r.quantity]))
}

/**
 * The error a promise rejects with (null if it resolves). Used instead of
 * `expect(promise).rejects`: with Bun 1.2.2 + Prisma 7 a service that queries
 * the DB inside `.rejects` never gets its query results back (the server
 * answers, the client stalls) — awaiting it in a try/catch works.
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
      saleNumber: 1000 + productCount * 10 + quantity,
      subtotal: new Prisma.Decimal(0),
      total: new Prisma.Decimal(0),
    },
  })
  await prisma.inventoryReservation.create({ data: { orderId: order.id, branchId, variantId, quantity } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'stock-edit', supabaseId: 'stock-edit' } })
  const store = await prisma.store.create({ data: { name: 'Stock Edit', subdomain: 'product-stock-edit-test', ownerId: user.id } })
  const main = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const north = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id, isMain: false } })

  const other = await prisma.user.create({ data: { email: OTHER_OWNER_EMAIL, username: 'stock-edit-other', supabaseId: 'stock-edit-other' } })
  const otherStore = await prisma.store.create({ data: { name: 'Otra', subdomain: 'product-stock-edit-other', ownerId: other.id } })
  const otherBranch = await prisma.branch.create({ data: { name: 'Ajena', storeId: otherStore.id, isMain: true } })

  userId = user.id
  storeId = store.id
  mainBranchId = main.id
  northBranchId = north.id
  otherStoreBranchId = otherBranch.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  productCount += 1
})

describe('updateFullProductData — never rewrites existing stock', () => {
  it('keeps each branch untouched even when the old form sends the total as initialStock', async () => {
    const { productId, variantId, sku } = await createProduct({ [mainBranchId]: 5, [northBranchId]: 3 })

    // What the old edit form sent on every save: the total of all branches
    await updateFullProductData(productId, { variants: [{ id: variantId, sku, price: 1000, initialStock: 8 }] }, userId)

    expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 5, [northBranchId]: 3 })
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(0)
  })

  it('updates the same variant when a simple product changes its SKU', async () => {
    const { productId, variantId } = await createProduct({ [mainBranchId]: 5, [northBranchId]: 3 })

    await updateFullProductData(productId, { variants: [{ id: variantId, sku: 'SKU-RENAMED', price: 1200 }] }, userId)

    const variants = await prisma.productVariant.findMany({ where: { productId, deletedAt: null } })
    expect(variants).toHaveLength(1)
    expect(variants[0].id).toBe(variantId)
    expect(variants[0].sku).toBe('SKU-RENAMED')
    expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 5, [northBranchId]: 3 })
  })

  it('sets initial stock in the main branch for a variant with no stock yet', async () => {
    const { productId, variantId, sku } = await createProduct({})

    await updateFullProductData(productId, { variants: [{ id: variantId, sku, price: 1000, initialStock: 7 }] }, userId)

    expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 7 })
  })

  it('sets initial stock for a variant added in the edit', async () => {
    const { productId, variantId, sku } = await createProduct({ [northBranchId]: 2 })

    await updateFullProductData(
      productId,
      { variants: [{ id: variantId, sku, price: 1000 }, { sku: `${sku}-NEW`, price: 1000, initialStock: 4 }] },
      userId
    )

    const added = await prisma.productVariant.findFirstOrThrow({ where: { productId, sku: `${sku}-NEW` } })
    expect(await stockByBranch(added.id)).toEqual({ [mainBranchId]: 4 })
    expect(await stockByBranch(variantId)).toEqual({ [northBranchId]: 2 })
  })

  it('never writes stock for a product that tracks expiry — it comes from lots', async () => {
    const { productId, variantId, sku } = await createProduct({}, { tracksExpiry: true })

    await updateFullProductData(productId, { variants: [{ id: variantId, sku, price: 1000, initialStock: 9 }] }, userId)

    expect(await stockByBranch(variantId)).toEqual({})
  })

  it('records a movement for each branch when a variant switches to unlimited stock', async () => {
    const { productId, variantId, sku } = await createProduct({ [mainBranchId]: 5, [northBranchId]: 3 })

    await updateFullProductData(productId, { variants: [{ id: variantId, sku, price: 1000, trackInventory: false }] }, userId)

    expect(await stockByBranch(variantId)).toEqual({})
    const movements = await prisma.inventoryMovement.findMany({ where: { variantId }, orderBy: { quantityDelta: 'asc' } })
    expect(movements.map((m) => m.quantityDelta)).toEqual([-5, -3])
    expect(movements.every((m) => m.type === 'MANUAL_ADJUSTMENT')).toBe(true)
  })

  // M14: "Stock ilimitado" on an expiry product would drop its stock rows and
  // freeze its lotes — the form locks the switch, the server rejects it too
  describe('unlimited stock on a product that tracks expiry', () => {
    async function createExpiryProductWithLot(quantity: number) {
      const product = await createProduct({ [mainBranchId]: quantity }, { tracksExpiry: true })
      await prisma.productBatch.create({
        data: {
          storeId,
          productId: product.productId,
          variantId: product.variantId,
          branchId: mainBranchId,
          quantity,
          expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          receivedAt: new Date(),
        },
      })
      return product
    }

    it('rejects a variant switching to unlimited while it has units in lotes, and leaves everything as it was', async () => {
      const { productId, variantId, sku } = await createExpiryProductWithLot(4)

      const error = await rejectionOf(
        updateFullProductData(productId, { variants: [{ id: variantId, sku, price: 1000, trackInventory: false }] }, userId)
      )

      expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.UNLIMITED_STOCK_WITH_LOTS)
      expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 4 })
      const variant = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })
      expect(variant.trackInventory).toBe(true)
    })

    it('rejects the whole product switching to unlimited while it has units in lotes', async () => {
      const { productId } = await createExpiryProductWithLot(2)

      const error = await rejectionOf(updateFullProductData(productId, { basicInfo: { trackInventory: false } }, userId))

      expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.UNLIMITED_STOCK_WITH_LOTS)
      const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } })
      expect(product.trackInventory).toBe(true)
    })

    it('lets a variant with nothing left go unlimited', async () => {
      const { productId, variantId, sku } = await createProduct({}, { tracksExpiry: true })

      await updateFullProductData(productId, { variants: [{ id: variantId, sku, price: 1000, trackInventory: false }] }, userId)

      const variant = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })
      expect(variant.trackInventory).toBe(false)
    })
  })
})

describe('adjustVariantStockService — "Ajustar stock"', () => {
  it('applies the new stock per branch, creates missing rows and writes one movement each', async () => {
    const { variantId } = await createProduct({ [mainBranchId]: 5 })

    const applied = await adjustVariantStockService(
      {
        variantId,
        adjustments: [
          { branchId: mainBranchId, expectedQuantity: 5, newQuantity: 12 },
          { branchId: northBranchId, expectedQuantity: null, newQuantity: 4 },
        ],
        reason: 'STOCK_RECEIVED',
        note: 'Llegó el proveedor',
      },
      storeId,
      userId
    )

    expect(applied).toHaveLength(2)
    expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 12, [northBranchId]: 4 })
    const movements = await prisma.inventoryMovement.findMany({ where: { variantId } })
    expect(movements.map((m) => m.quantityDelta).sort((a, b) => a - b)).toEqual([4, 7])
    expect(movements.every((m) => m.type === 'MANUAL_ADJUSTMENT' && m.createdByUserId === userId)).toBe(true)
    expect(movements[0].metadata).toMatchObject({ reason: 'STOCK_RECEIVED', note: 'Llegó el proveedor' })
  })

  it('applies nothing when a branch changed since the dialog opened', async () => {
    const { variantId } = await createProduct({ [mainBranchId]: 5, [northBranchId]: 3 })
    // A sale took one unit after the dialog showed 3 at Norte
    await prisma.$executeRaw`UPDATE variant_inventory SET quantity = 2 WHERE variant_id = ${variantId} AND branch_id = ${northBranchId}`

    expect(
      await rejectionOf(
        adjustVariantStockService(
          {
            variantId,
            adjustments: [
              { branchId: mainBranchId, expectedQuantity: 5, newQuantity: 10 },
              { branchId: northBranchId, expectedQuantity: 3, newQuantity: 6 },
            ],
            reason: 'COUNT_CORRECTION',
          },
          storeId,
          userId
        )
      )
    ).toBe(PRODUCT_ERROR_MESSAGES.STOCK_ADJUSTMENT_CONFLICT)

    // All or nothing: Centro wasn't touched either
    expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 5, [northBranchId]: 2 })
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(0)
  })

  it('lets only one of two simultaneous adjustments from the same numbers through', async () => {
    const { variantId } = await createProduct({ [mainBranchId]: 5 })
    const adjust = (newQuantity: number) =>
      adjustVariantStockService(
        { variantId, adjustments: [{ branchId: mainBranchId, expectedQuantity: 5, newQuantity }], reason: 'COUNT_CORRECTION' },
        storeId,
        userId
      )

    const results = await Promise.allSettled([adjust(8), adjust(9)])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(1)
  })

  it('blocks lowering stock under what storefront orders hold, but allows raising', async () => {
    const { variantId } = await createProduct({ [mainBranchId]: 5 })
    await reserve(variantId, mainBranchId, 3)

    expect(
      await rejectionOf(
        adjustVariantStockService(
          { variantId, adjustments: [{ branchId: mainBranchId, expectedQuantity: 5, newQuantity: 2 }], reason: 'DAMAGE_OR_LOSS' },
          storeId,
          userId
        )
      )
    ).toBe(PRODUCT_ERROR_MESSAGES.STOCK_BELOW_RESERVED)

    await adjustVariantStockService(
      { variantId, adjustments: [{ branchId: mainBranchId, expectedQuantity: 5, newQuantity: 3 }], reason: 'DAMAGE_OR_LOSS' },
      storeId,
      userId
    )
    expect(await stockByBranch(variantId)).toEqual({ [mainBranchId]: 3 })
  })

  it('rejects products that track expiry, unlimited stock and branches of another store', async () => {
    const expiry = await createProduct({ [mainBranchId]: 5 }, { tracksExpiry: true })
    expect(
      await rejectionOf(
        adjustVariantStockService(
          { variantId: expiry.variantId, adjustments: [{ branchId: mainBranchId, expectedQuantity: 5, newQuantity: 6 }], reason: 'OTHER' },
          storeId,
          userId
        )
      )
    ).toBe(PRODUCT_ERROR_MESSAGES.STOCK_MANAGED_BY_EXPIRY)

    const unlimited = await createProduct({}, { trackInventory: false })
    expect(
      await rejectionOf(
        adjustVariantStockService(
          { variantId: unlimited.variantId, adjustments: [{ branchId: mainBranchId, expectedQuantity: null, newQuantity: 6 }], reason: 'OTHER' },
          storeId,
          userId
        )
      )
    ).toBe(PRODUCT_ERROR_MESSAGES.STOCK_UNLIMITED)

    const regular = await createProduct({ [mainBranchId]: 5 })
    expect(
      await rejectionOf(
        adjustVariantStockService(
          { variantId: regular.variantId, adjustments: [{ branchId: otherStoreBranchId, expectedQuantity: null, newQuantity: 6 }], reason: 'OTHER' },
          storeId,
          userId
        )
      )
    ).toBe(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    expect(await stockByBranch(regular.variantId)).toEqual({ [mainBranchId]: 5 })
  })

  it('shows every active branch, main first, with what reservations hold', async () => {
    const { variantId } = await createProduct({ [northBranchId]: 4 })
    await reserve(variantId, northBranchId, 1)

    const overview = await getVariantStockOverviewData(variantId, storeId)

    expect(overview?.trackInventory).toBe(true)
    expect(overview?.branches).toEqual([
      { branchId: mainBranchId, branchName: 'Centro', isMain: true, quantity: null, reserved: 0 },
      { branchId: northBranchId, branchName: 'Norte', isMain: false, quantity: 4, reserved: 1 },
    ])
    // Another store's variant isn't visible
    expect(await getVariantStockOverviewData(variantId, 'not-this-store')).toBeNull()
  })
})
