/**
 * countOutOfStockProductsData — DB tests
 *
 * Writes real rows: only via `bun run test:db` with TEST_DATABASE_URL pointing at a throwaway
 * database (agent-os/test-database.md). Never against `.env`.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { countOutOfStockProductsData } from '@/features/products/data/count-out-of-stock-products.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'out-of-stock-count-test@example.com'

let storeId: string
let openBranchId: string
let closedBranchId: string
let n = 0

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
  await prisma.productVariant.deleteMany({ where: { product: { store } } })
  await prisma.product.deleteMany({ where: { store } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function makeProduct(opts: { branchId?: string; quantity?: number; trackInventory?: boolean }) {
  n += 1
  const product = await prisma.product.create({
    data: { name: `P${n}`, slug: `oos-${n}`, storeId, status: 'ACTIVE', trackInventory: opts.trackInventory ?? true },
  })
  const variant = await prisma.productVariant.create({
    data: { sku: `OOS-${n}`, price: 10, productId: product.id, storeId, trackInventory: opts.trackInventory ?? true },
  })
  if (opts.branchId) {
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId: opts.branchId, quantity: opts.quantity ?? 0 } })
  }
  return product
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'oos-test', supabaseId: 'oos-test' } })
  const store = await prisma.store.create({ data: { name: 'OOS', subdomain: 'oos-test', ownerId: user.id } })
  storeId = store.id
  openBranchId = (await prisma.branch.create({ data: { name: 'Centro', storeId, isMain: true } })).id
  closedBranchId = (await prisma.branch.create({ data: { name: 'Cerrada', storeId, deletedAt: new Date() } })).id
})

afterAll(async () => {
  await cleanup()
})

describe('countOutOfStockProductsData', () => {
  it('counts a product with zero stock, one whose only units are in a closed branch, and ignores the rest', async () => {
    await makeProduct({ branchId: openBranchId, quantity: 0 })
    await makeProduct({ branchId: closedBranchId, quantity: 7 })
    await makeProduct({ branchId: openBranchId, quantity: 3 })
    await makeProduct({ branchId: openBranchId, quantity: 0, trackInventory: false })

    expect(await countOutOfStockProductsData(storeId)).toBe(2)
  })
})
