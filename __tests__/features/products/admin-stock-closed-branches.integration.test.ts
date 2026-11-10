/**
 * Admin panel's "Stock total" no longer sums closed branches — Integration Tests
 * (sales-full-audit-2026-10-28.md, M25 resto; agent-os/audits/sales-m25-admin-stock-closed-branches.md)
 *
 * Before: getProductAdminDetailData, getProductAdminVariantsData,
 * getVariantAdminDetailData and getProductsData summed `VariantInventory`
 * across every branch, including ones archived (`branch.deletedAt != null`).
 * getProductForEditData already filtered them out ("Editar producto" was
 * correct); the other four now follow the same `branch: { deletedAt: null }`
 * filter.
 *
 * Against the real dev DB — exercises the actual Prisma query, not a mock.
 */

import { beforeAll, afterAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { getProductAdminDetailData } from '@/features/products/data/get-product-admin-detail.data'
import { getProductAdminVariantsData } from '@/features/products/data/get-product-admin-variants.data'
import { getProductsData } from '@/features/products/data/get-products.data'
import { getVariantAdminDetailData } from '@/features/products/data/get-variant-admin-detail.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'admin-stock-closed-branches-test@example.com'

let storeId: string
let activeBranchId: string
let closedBranchId: string
let productCount = 0

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
  await prisma.productVariant.deleteMany({ where: { product: { store } } })
  await prisma.product.deleteMany({ where: { store } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** A simple product with one variant, with the given stock per branch. */
async function createProduct(stock: Record<string, number>) {
  productCount += 1
  const product = await prisma.product.create({
    data: {
      name: `Producto ${productCount}`,
      slug: `admin-stock-closed-branches-${productCount}`,
      storeId,
      status: 'ACTIVE',
      trackInventory: true,
    },
  })
  const variant = await prisma.productVariant.create({
    data: { sku: `ADMIN-STOCK-${productCount}`, price: 1000, productId: product.id, storeId: product.storeId },
  })
  for (const [branchId, quantity] of Object.entries(stock)) {
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId, quantity } })
  }
  return { productId: product.id, variantId: variant.id }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'admin-stock-closed', supabaseId: 'admin-stock-closed' },
  })
  const store = await prisma.store.create({
    data: { name: 'Admin Stock Closed Branches', subdomain: 'admin-stock-closed-branches-test', ownerId: user.id },
  })
  const active = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const closed = await prisma.branch.create({
    data: { name: 'Sucursal cerrada', storeId: store.id, isMain: false, deletedAt: new Date() },
  })

  storeId = store.id
  activeBranchId = active.id
  closedBranchId = closed.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  productCount += 1
})

describe('getProductAdminDetailData', () => {
  it('excludes closed branches from totalStock, branchCount and the inventory breakdown', async () => {
    const { productId, variantId } = await createProduct({ [activeBranchId]: 3, [closedBranchId]: 5 })

    const detail = await getProductAdminDetailData(productId, storeId)

    expect(detail?.totalStock).toBe(3)
    expect(detail?.branchCount).toBe(1)
    const variant = detail?.variants.find((v) => v.id === variantId)
    expect(variant?.totalStock).toBe(3)
    expect(variant?.inventory).toEqual([{ branchId: activeBranchId, branchName: 'Centro', quantity: 3, lowStockThreshold: expect.any(Number) }])
  })

  it('gives 0, not the closed branch total, when the only stock is at a closed branch', async () => {
    const { productId, variantId } = await createProduct({ [closedBranchId]: 5 })

    const detail = await getProductAdminDetailData(productId, storeId)

    expect(detail?.totalStock).toBe(0)
    expect(detail?.variants.find((v) => v.id === variantId)?.totalStock).toBe(0)
    expect(detail?.outOfStockVariantCount).toBe(1)
  })
})

describe('getProductAdminVariantsData', () => {
  it('excludes closed branches from totalStock', async () => {
    const { productId, variantId } = await createProduct({ [activeBranchId]: 3, [closedBranchId]: 5 })

    const variants = await getProductAdminVariantsData(productId, storeId)

    expect(variants?.find((v) => v.id === variantId)?.totalStock).toBe(3)
  })
})

describe('getVariantAdminDetailData', () => {
  it('excludes closed branches from totalStock and the inventory breakdown', async () => {
    const { productId, variantId } = await createProduct({ [activeBranchId]: 3, [closedBranchId]: 5 })
    void productId

    const detail = await getVariantAdminDetailData(variantId, storeId)

    expect(detail?.totalStock).toBe(3)
    expect(detail?.inventory).toEqual([
      { branchId: activeBranchId, branchName: 'Centro', quantity: 3, lowStockThreshold: expect.any(Number), isMain: true },
    ])
  })
})

describe('getProductsData', () => {
  it('excludes closed branches from totalStock in the list, with or without a branchId filter', async () => {
    const { variantId } = await createProduct({ [activeBranchId]: 3, [closedBranchId]: 5 })

    const noFilter = await getProductsData({ storeId })
    const variantNoFilter = noFilter.data.flatMap((p) => p.variants).find((v) => v.id === variantId)
    expect(variantNoFilter?.totalStock).toBe(3)

    const activeFilter = await getProductsData({ storeId, branchId: activeBranchId })
    expect(activeFilter.data.flatMap((p) => p.variants).find((v) => v.id === variantId)?.totalStock).toBe(3)

    const closedFilter = await getProductsData({ storeId, branchId: closedBranchId })
    expect(closedFilter.data.flatMap((p) => p.variants).find((v) => v.id === variantId)?.totalStock).toBe(0)
  })
})
