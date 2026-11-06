/**
 * The initial lote is created with the product — Integration Tests
 * (sales-full-audit-2026-10-28.md, A9)
 *
 * Before: the create wrote `initialStock` at the main branch, and the browser
 * then created the initial lote in another call, at the branch the merchant
 * chose. With the lote at a branch other than the main one, the same units
 * were counted twice (main without a lote + lote elsewhere), and a failed
 * second call left stock without a lote. Now a product that tracks expiry
 * gets its stock only from its lotes, inside the same transaction.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { createFullProductData } from '@/features/products/data/create-full-product.data'
import type { CreateFullProductInput } from '@/features/products/types'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'create-product-initial-batch-test@example.com'
const OTHER_OWNER_EMAIL = 'create-product-initial-batch-other@example.com'

let storeId: string
let centroId: string
let norteId: string
let archivedId: string
let otherStoreBranchId: string
let productCount = 0

async function cleanup() {
  for (const email of [OWNER_EMAIL, OTHER_OWNER_EMAIL]) {
    const store = { owner: { email } }
    await prisma.productBatch.deleteMany({ where: { store } })
    await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
    await prisma.productVariant.deleteMany({ where: { product: { store } } })
    await prisma.product.deleteMany({ where: { store } })
    await prisma.branch.deleteMany({ where: { store } })
    await prisma.store.deleteMany({ where: store })
    await prisma.user.deleteMany({ where: { email } })
  }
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

function productInput(variants: CreateFullProductInput['variants'], tracksExpiry = true): CreateFullProductInput {
  productCount += 1
  return {
    storeId,
    basicInfo: {
      name: `Leche ${productCount}`,
      slug: `initial-batch-${productCount}`,
      status: 'ACTIVE',
      isDigital: false,
      isFeatured: false,
      isNew: false,
      allowPromotions: true,
      trackInventory: true,
      tracksExpiry,
    },
    variants,
  }
}

const lote = (branchId: string, quantity: number) => ({ branchId, quantity, expiryDate: new Date('2026-12-31'), batchCode: 'LOT-1' })

/** Stock and lote quantities of a variant, per branch. */
async function stockOf(variantId: string) {
  const [rows, lots] = await Promise.all([
    prisma.variantInventory.findMany({ where: { variantId }, select: { branchId: true, quantity: true } }),
    prisma.productBatch.findMany({ where: { variantId }, select: { branchId: true, quantity: true } }),
  ])
  return {
    stock: Object.fromEntries(rows.map((r) => [r.branchId, r.quantity])),
    lots: Object.fromEntries(lots.map((l) => [l.branchId, l.quantity])),
  }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'initial-batch', supabaseId: 'initial-batch' } })
  const store = await prisma.store.create({ data: { name: 'Lote inicial', subdomain: 'initial-batch-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  const archived = await prisma.branch.create({ data: { name: 'Cerrada', storeId: store.id, deletedAt: new Date() } })

  const other = await prisma.user.create({ data: { email: OTHER_OWNER_EMAIL, username: 'initial-batch-other', supabaseId: 'initial-batch-other' } })
  const otherStore = await prisma.store.create({ data: { name: 'Otra', subdomain: 'initial-batch-other-test', ownerId: other.id } })
  const otherBranch = await prisma.branch.create({ data: { name: 'Otra', storeId: otherStore.id, isMain: true } })

  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  archivedId = archived.id
  otherStoreBranchId = otherBranch.id
})

afterAll(async () => {
  await cleanup()
})

describe('a product that tracks expiry', () => {
  it('simple, lote at a branch that is not the main one: 20 units at Norte, nothing at Centro', async () => {
    const product = await createFullProductData(
      productInput([{ sku: 'IB-SIMPLE', price: 100, initialStock: 20, initialBatch: lote(norteId, 20) }]),
    )

    expect(await stockOf(product.variants[0].id)).toEqual({ stock: { [norteId]: 20 }, lots: { [norteId]: 20 } })
  })

  it('with variants: each variant gets its own lote at its own branch, and stock equals it', async () => {
    const product = await createFullProductData(
      productInput([
        { sku: 'IB-ENTERA', price: 100, initialStock: 5, initialBatch: lote(norteId, 5) },
        { sku: 'IB-DESCREMADA', price: 120, initialStock: 3, initialBatch: lote(centroId, 3) },
        { sku: 'IB-SIN-STOCK', price: 120, initialStock: 0 },
      ]),
    )
    const [entera, descremada, sinStock] = product.variants

    expect(await stockOf(entera.id)).toEqual({ stock: { [norteId]: 5 }, lots: { [norteId]: 5 } })
    expect(await stockOf(descremada.id)).toEqual({ stock: { [centroId]: 3 }, lots: { [centroId]: 3 } })
    expect(await stockOf(sinStock.id)).toEqual({ stock: {}, lots: {} })
  })

  it('never creates stock without a lote, even if initialStock or inventory rows are sent', async () => {
    const product = await createFullProductData({
      ...productInput([{ sku: 'IB-SOLO-STOCK', price: 100, initialStock: 8 }]),
      inventory: [{ variantSku: 'IB-SOLO-STOCK', branchId: norteId, quantity: 4 }],
    })

    expect(await stockOf(product.variants[0].id)).toEqual({ stock: {}, lots: {} })
  })

  it('a variant with unlimited stock gets no lote', async () => {
    const product = await createFullProductData(
      productInput([{ sku: 'IB-ILIMITADA', price: 100, trackInventory: false, initialBatch: lote(centroId, 5) }]),
    )

    expect(await stockOf(product.variants[0].id)).toEqual({ stock: {}, lots: {} })
  })

  it('rejects a lote at an archived branch or another store’s, and creates nothing', async () => {
    for (const branchId of [archivedId, otherStoreBranchId]) {
      const input = productInput([{ sku: `IB-MALA-${productCount}`, price: 100, initialBatch: lote(branchId, 5) }])
      expect(await rejectionOf(createFullProductData(input))).toBe(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND)
      expect(await prisma.product.count({ where: { storeId, slug: input.basicInfo.slug } })).toBe(0)
    }
    expect(await prisma.productBatch.count({ where: { branchId: { in: [archivedId, otherStoreBranchId] } } })).toBe(0)
  })
})

describe('a product without expiry (unchanged)', () => {
  it('initialStock goes to the main branch and no lote is created, even if one is sent', async () => {
    const product = await createFullProductData(
      productInput([{ sku: 'IB-REMERA', price: 100, initialStock: 6, initialBatch: lote(norteId, 6) }], false),
    )

    expect(await stockOf(product.variants[0].id)).toEqual({ stock: { [centroId]: 6 }, lots: {} })
  })
})
