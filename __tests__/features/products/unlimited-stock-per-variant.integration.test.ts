/**
 * "Stock ilimitado" lives on each variant — Integration Tests
 * (sales-full-audit-2026-10-28.md, bajo "cancelar no repone si se apagó el
 * control de stock"; plan: agent-os/audits/sales-bajo-restock-untracked.md)
 *
 * A simple product's "Stock ilimitado" used to turn off the product's flag and
 * leave its stock rows in place, unused. Cancelling a sale made before never
 * put the units back into those rows (the variant no longer counted stock), so
 * turning the count back on showed fewer units than there were. Now the switch
 * is always the variant's, and going unlimited clears the rows with an
 * adjustment, so there is nothing left behind to restock wrong.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { UNLIMITED_STOCK_MOVEMENT_REASON } from '@/features/products/constants/stock-adjustment.constants'
import { createFullProductData } from '@/features/products/data/create-full-product.data'
import { updateFullProductData } from '@/features/products/data/update-full-product.data'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'unlimited-per-variant-test@example.com'

let userId: string
let storeId: string
let mainBranchId: string
let northBranchId: string
let productCount = 0

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store } }
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store } } })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store } })
  await prisma.productBatch.deleteMany({ where: { product: { store } } })
  await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
  await prisma.productVariant.deleteMany({ where: { product: { store } } })
  await prisma.product.deleteMany({ where: { store } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store } } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** A product with one variant per entry of `stocks`, each with its stock per branch. */
async function createProduct(stocks: Array<Record<string, number>>, options: { tracksExpiry?: boolean } = {}) {
  productCount += 1
  const product = await prisma.product.create({
    data: { name: `Producto ${productCount}`, slug: `unlimited-pv-${productCount}`, storeId, status: 'ACTIVE', tracksExpiry: options.tracksExpiry ?? false },
  })
  const variants = []
  for (const [index, stock] of stocks.entries()) {
    const variant = await prisma.productVariant.create({
      data: { sku: `UNL-PV-${productCount}-${index}`, price: 1000, productId: product.id, storeId: product.storeId },
    })
    for (const [branchId, quantity] of Object.entries(stock)) {
      await prisma.variantInventory.create({ data: { variantId: variant.id, branchId, quantity } })
    }
    variants.push({ id: variant.id, sku: variant.sku })
  }
  return { productId: product.id, variants }
}

async function stockByBranch(variantId: string) {
  const rows = await prisma.variantInventory.findMany({ where: { variantId }, select: { branchId: true, quantity: true } })
  return Object.fromEntries(rows.map((r) => [r.branchId, r.quantity]))
}

async function unlimitedAdjustments(variantId: string) {
  const movements = await prisma.inventoryMovement.findMany({
    where: { variantId, type: 'MANUAL_ADJUSTMENT' },
    select: { branchId: true, quantityDelta: true, metadata: true },
  })
  return movements.filter((m) => (m.metadata as { reason?: string } | null)?.reason === UNLIMITED_STOCK_MOVEMENT_REASON)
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

const BASIC_INFO = { status: 'ACTIVE' as const, isDigital: false, isFeatured: false, isNew: false, allowPromotions: true }

/** What the edit form sends for a simple product: the switch on the variant, the product always tracked. */
function saveSimple(productId: string, variant: { id: string; sku: string }, tracked: boolean, initialStock?: number) {
  return updateFullProductData(
    productId,
    { basicInfo: { trackInventory: true }, variants: [{ id: variant.id, sku: variant.sku, price: 1000, trackInventory: tracked, initialStock }] },
    userId,
  )
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'unlimited-pv', supabaseId: 'unlimited-pv' } })
  const store = await prisma.store.create({ data: { name: 'Unlimited PV', subdomain: 'unlimited-pv-test', ownerId: user.id } })
  const main = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const north = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id, isMain: false } })
  await prisma.branchPaymentMethod.create({ data: { branchId: main.id, method: 'CASH' } })

  userId = user.id
  storeId = store.id
  mainBranchId = main.id
  northBranchId = north.id
})

afterAll(async () => {
  await cleanup()
})

describe('a simple product on "Stock ilimitado"', () => {
  it('is saved on its variant, clears the rows and leaves one adjustment per branch', async () => {
    const { productId, variants: [variant] } = await createProduct([{ [mainBranchId]: 7, [northBranchId]: 3 }])

    await saveSimple(productId, variant, false)

    expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).trackInventory).toBe(true)
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).trackInventory).toBe(false)
    expect(await stockByBranch(variant.id)).toEqual({})
    const adjustments = await unlimitedAdjustments(variant.id)
    expect(adjustments.map((m) => [m.branchId, m.quantityDelta]).sort()).toEqual(
      [[mainBranchId, -7], [northBranchId, -3]].sort(),
    )
  })

  it('back to counted starts from the stock typed then, never the old numbers', async () => {
    const { productId, variants: [variant] } = await createProduct([{ [mainBranchId]: 7 }])
    await saveSimple(productId, variant, false)

    await saveSimple(productId, variant, true, 5)

    expect(await stockByBranch(variant.id)).toEqual({ [mainBranchId]: 5 })
  })

  it('saving it again while unlimited writes no more adjustments', async () => {
    const { productId, variants: [variant] } = await createProduct([{ [mainBranchId]: 4 }])
    await saveSimple(productId, variant, false)

    await saveSimple(productId, variant, false)

    expect(await unlimitedAdjustments(variant.id)).toHaveLength(1)
  })

  it('with units in lotes it is still rejected, and nothing is cleared (M14)', async () => {
    const { productId, variants: [variant] } = await createProduct([{ [mainBranchId]: 6 }], { tracksExpiry: true })
    await prisma.productBatch.create({
      data: { storeId, productId, variantId: variant.id, branchId: mainBranchId, quantity: 6, expiryDate: new Date(Date.now() + 30 * 86400000), receivedAt: new Date() },
    })

    const error = await rejectionOf(saveSimple(productId, variant, false))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.UNLIMITED_STOCK_WITH_LOTS)
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).trackInventory).toBe(true)
    expect(await stockByBranch(variant.id)).toEqual({ [mainBranchId]: 6 })
  })
})

describe('a caller that still sends the product as unlimited', () => {
  it('gets every variant unlimited, with their rows cleared, and the product stays tracked', async () => {
    const { productId, variants } = await createProduct([{ [mainBranchId]: 2 }, { [northBranchId]: 5 }])

    await updateFullProductData(productId, { basicInfo: { trackInventory: false } }, userId)

    expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).trackInventory).toBe(true)
    for (const variant of variants) {
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).trackInventory).toBe(false)
      expect(await stockByBranch(variant.id)).toEqual({})
      expect(await unlimitedAdjustments(variant.id)).toHaveLength(1)
    }
  })
})

describe('creating a product', () => {
  it('an unlimited variant gets no stock row, even if a number came along', async () => {
    productCount += 1
    const created = await createFullProductData({
      storeId,
      basicInfo: { ...BASIC_INFO, name: `Nuevo ${productCount}`, slug: `unlimited-pv-new-${productCount}`, trackInventory: true },
      variants: [{ sku: `UNL-PV-NEW-${productCount}`, price: 1000, initialStock: 4, trackInventory: false }],
    })

    const [variant] = await prisma.productVariant.findMany({ where: { productId: created.id } })
    expect(variant.trackInventory).toBe(false)
    expect(await stockByBranch(variant.id)).toEqual({})
  })

  it('the product sent as unlimited is saved tracked, with its variants unlimited', async () => {
    productCount += 1
    const created = await createFullProductData({
      storeId,
      basicInfo: { ...BASIC_INFO, name: `Nuevo ${productCount}`, slug: `unlimited-pv-new-${productCount}`, trackInventory: false },
      variants: [{ sku: `UNL-PV-NEW-${productCount}`, price: 1000, initialStock: 4 }],
    })

    expect((await prisma.product.findUniqueOrThrow({ where: { id: created.id } })).trackInventory).toBe(true)
    const [variant] = await prisma.productVariant.findMany({ where: { productId: created.id } })
    expect(variant.trackInventory).toBe(false)
    expect(await stockByBranch(variant.id)).toEqual({})
  })
})

describe('the bajo: cancelling after the stock count was turned off', () => {
  it('leaves nothing to restock wrong, and turning the count back on shows what was loaded', async () => {
    const { productId, variants: [variant] } = await createProduct([{ [northBranchId]: 10 }])
    const order = await createPosOrderService(userId, {
      storeId,
      branchId: mainBranchId,
      items: [{ productId, variantId: variant.id, quantity: 3, price: 1000 }],
      checkoutMode: 'PAID',
      // Picked up later at another branch: the sale stays open, with the stock
      // already deducted there
      fulfillmentType: 'PICKUP',
      pickupBranchId: northBranchId,
      payments: [{ method: 'CASH', amount: 3000 }],
    })
    expect(await stockByBranch(variant.id)).toEqual({ [northBranchId]: 7 })

    await saveSimple(productId, variant, false)
    await cancelOrderService({
      orderId: order.orderId,
      cancelledByUserId: userId,
      stockReturnMode: 'RESTOCK_ALL',
      reasonCode: 'customer_changed_mind',
      depositDecision: { choice: 'REFUND' },
    })

    expect(await stockByBranch(variant.id)).toEqual({})
    expect(await prisma.inventoryMovement.count({ where: { orderId: order.orderId, type: 'CANCEL_RESTOCK' } })).toBe(0)

    await saveSimple(productId, variant, true, 10)
    expect(await stockByBranch(variant.id)).toEqual({ [mainBranchId]: 10 })
  })
})
