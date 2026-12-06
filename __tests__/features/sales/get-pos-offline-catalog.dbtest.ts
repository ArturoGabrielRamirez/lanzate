/**
 * getPosOfflineCatalogData / getPosOfflineCatalogService - DB Tests (offline, stage 3a, spec 4.2)
 *
 * Against a throwaway database (bun run test:db get-pos-offline-catalog):
 * - Three pages over a store with active, draft, archived and deleted products: only the sellable ones
 *   (ACTIVE, not deleted, like searchPosProductsData) come back, each once, ordered by id, and the last page has
 *   `nextCursor: null`.
 * - A deleted variant is out; a deleted (closed) branch adds no stock; the stock of open branches is summed.
 * - A variant `cost` stored in the database never reaches the result.
 * - A product of another store never shows (also when its id is used as the cursor).
 * - The cursor product is deleted or archived between two pages: the next page still brings the following
 *   products (`id > cursor`, not Prisma `cursor` + `skip`).
 * Rows are created under their own owner and stores, and cleaned by store id (always filtered by store).
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { getPosOfflineCatalogData } from '@/features/sales/data/get-pos-offline-catalog.data'
import { getPosOfflineCatalogService } from '@/features/sales/services/get-pos-offline-catalog.service'
import { prisma } from '@/lib/prisma'

import type { ProductStatus } from '@prisma/client'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'pos-offline-catalog-owner@example.com'

let storeAId: string
let storeBId: string
let storeCId: string
let mainAId: string
let secondAId: string
let closedAId: string
let mainBId: string

async function cleanup() {
  const owners = await prisma.user.findMany({ where: { email: OWNER_EMAIL }, select: { id: true } })
  const ownerIds = owners.map((owner) => owner.id)
  if (ownerIds.length === 0) return
  const stores = await prisma.store.findMany({ where: { ownerId: { in: ownerIds } }, select: { id: true } })
  const storeIds = stores.map((store) => store.id)
  if (storeIds.length > 0) {
    await prisma.variantInventory.deleteMany({ where: { variant: { storeId: { in: storeIds } } } })
    await prisma.productVariant.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.product.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.branch.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.store.deleteMany({ where: { id: { in: storeIds } } })
  }
  await prisma.user.deleteMany({ where: { id: { in: ownerIds } } })
}

let seq = 0
async function createProduct(params: {
  storeId: string
  name: string
  status?: ProductStatus
  deletedAt?: Date | null
  variants?: Array<{
    sku: string
    cost?: number
    deletedAt?: Date | null
    stock?: Array<{ branchId: string; quantity: number }>
  }>
}) {
  seq += 1
  const product = await prisma.product.create({
    data: {
      storeId: params.storeId,
      name: params.name,
      slug: `poc-slug-${seq}-${Math.random().toString(36).slice(2, 8)}`,
      status: params.status ?? 'ACTIVE',
      deletedAt: params.deletedAt ?? null,
    },
  })
  for (const v of params.variants ?? [{ sku: `POC-AUTO-${seq}` }]) {
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        storeId: params.storeId,
        sku: v.sku,
        price: 1000.5,
        cost: v.cost ?? null,
        deletedAt: v.deletedAt ?? null,
      },
    })
    for (const s of v.stock ?? []) {
      await prisma.variantInventory.create({ data: { variantId: variant.id, branchId: s.branchId, quantity: s.quantity } })
    }
  }
  return product.id
}

/** Walks every page with the real service and returns the pages. */
async function walk(storeId: string, limit: number) {
  const pages: Awaited<ReturnType<typeof getPosOfflineCatalogService>>[] = []
  let cursor: string | null = null
  for (let guard = 0; guard < 20; guard += 1) {
    const page: Awaited<ReturnType<typeof getPosOfflineCatalogService>> = await getPosOfflineCatalogService({
      storeId,
      cursor,
      limit,
    })
    pages.push(page)
    if (!page.nextCursor) break
    cursor = page.nextCursor
  }
  return pages
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'pos-offline-catalog-owner', supabaseId: 'pos-offline-catalog-owner' },
  })
  storeAId = (await prisma.store.create({ data: { name: 'Catalogo A', subdomain: 'poc-a', ownerId: owner.id } })).id
  storeBId = (await prisma.store.create({ data: { name: 'Catalogo B', subdomain: 'poc-b', ownerId: owner.id } })).id
  storeCId = (await prisma.store.create({ data: { name: 'Catalogo C', subdomain: 'poc-c', ownerId: owner.id } })).id
  mainAId = (await prisma.branch.create({ data: { name: 'Principal A', isMain: true, storeId: storeAId } })).id
  secondAId = (await prisma.branch.create({ data: { name: 'Segunda A', storeId: storeAId } })).id
  closedAId = (await prisma.branch.create({ data: { name: 'Cerrada A', storeId: storeAId, deletedAt: new Date() } })).id
  mainBId = (await prisma.branch.create({ data: { name: 'Principal B', isMain: true, storeId: storeBId } })).id
})

afterAll(async () => {
  await cleanup()
})

describe('offline catalog: pages', () => {
  it('three pages: only sellable products, each once, ordered by id, last page without cursor', async () => {
    const sellable: string[] = []
    for (let i = 0; i < 5; i += 1) {
      sellable.push(await createProduct({ storeId: storeAId, name: `Vendible ${i}`, variants: [{ sku: `POC-V-${i}` }] }))
    }
    const draft = await createProduct({ storeId: storeAId, name: 'Borrador', status: 'DRAFT', variants: [{ sku: 'POC-D-1' }] })
    const archived = await createProduct({ storeId: storeAId, name: 'Archivado', status: 'ARCHIVED', variants: [{ sku: 'POC-A-1' }] })
    const deleted = await createProduct({
      storeId: storeAId,
      name: 'Eliminado',
      status: 'ARCHIVED',
      deletedAt: new Date(),
      variants: [{ sku: 'POC-X-1' }],
    })
    const deletedActive = await createProduct({
      storeId: storeAId,
      name: 'Activo eliminado',
      deletedAt: new Date(),
      variants: [{ sku: 'POC-X-2' }],
    })

    // The data layer asks one more row than the limit, so this walk uses the raw limit of 2 (service level)
    const pages = await walk(storeAId, 2)

    expect(pages).toHaveLength(3)
    expect(pages.map((p) => p.products.length)).toEqual([2, 2, 1])
    expect(pages.map((p) => p.nextCursor !== null)).toEqual([true, true, false])

    const ids = pages.flatMap((p) => p.products.map((x) => x.id))
    expect(ids).toEqual([...sellable].sort())
    expect(new Set(ids).size).toBe(ids.length)
    for (const hidden of [draft, archived, deleted, deletedActive]) expect(ids).not.toContain(hidden)

    // Each cursor is the id of the last product of its page
    expect(pages[0].nextCursor).toBe(pages[0].products[1].id)
    expect(pages[1].nextCursor).toBe(pages[1].products[1].id)
  })

  it('a store without products gives an empty page and no cursor', async () => {
    const page = await getPosOfflineCatalogService({ storeId: storeCId, cursor: null, limit: 50 })

    expect(page.products).toEqual([])
    expect(page.nextCursor).toBeNull()
  })
})

describe('offline catalog: variants, stock and cost', () => {
  it('a deleted variant is out; a closed branch adds no stock; open branches are summed; the price is a number', async () => {
    const id = await createProduct({
      storeId: storeAId,
      name: 'Stock Mixto',
      variants: [
        {
          sku: 'POC-S-LIVE',
          stock: [
            { branchId: mainAId, quantity: 5 },
            { branchId: secondAId, quantity: 7 },
            { branchId: closedAId, quantity: 100 },
          ],
        },
        { sku: 'POC-S-GONE', deletedAt: new Date() },
      ],
    })

    const rows = await getPosOfflineCatalogData({ storeId: storeAId, cursor: null, limit: 1000 })
    const row = rows.find((r) => r.id === id)
    expect(row?.variants.map((v) => v.sku)).toEqual(['POC-S-LIVE'])

    const pages = await walk(storeAId, 50)
    const product = pages.flatMap((p) => p.products).find((p) => p.id === id)
    const variant = product?.variants[0]
    expect(variant?.stockByBranch).toEqual({ [mainAId]: 5, [secondAId]: 7 })
    expect(Object.keys(variant?.stockByBranch ?? {})).not.toContain(closedAId)
    expect(variant?.price).toBe(1000.5)
  })

  it('a variant that only has stock in a closed branch has an empty stock map', async () => {
    const id = await createProduct({
      storeId: storeAId,
      name: 'Solo Sucursal Cerrada',
      variants: [{ sku: 'POC-C-1', stock: [{ branchId: closedAId, quantity: 50 }] }],
    })

    const pages = await walk(storeAId, 50)
    const variant = pages.flatMap((p) => p.products).find((p) => p.id === id)?.variants[0]

    expect(variant?.stockByBranch).toEqual({})
  })

  it('the stored cost never reaches the result', async () => {
    const id = await createProduct({
      storeId: storeAId,
      name: 'Con Costo',
      variants: [{ sku: 'POC-COST-1', cost: 777.25 }],
    })

    const pages = await walk(storeAId, 50)
    const product = pages.flatMap((p) => p.products).find((p) => p.id === id)

    expect(product).toBeDefined()
    expect(JSON.stringify(pages)).not.toContain('"cost"')
    expect(JSON.stringify(pages)).not.toContain('777.25')
  })
})

describe('offline catalog: other stores', () => {
  it('a product of another store never shows, not even with the same name or SKU', async () => {
    const mine = await createProduct({ storeId: storeAId, name: 'Compartido', variants: [{ sku: 'POC-SHARED' }] })
    const theirs = await createProduct({
      storeId: storeBId,
      name: 'Compartido',
      variants: [{ sku: 'POC-SHARED', stock: [{ branchId: mainBId, quantity: 9 }] }],
    })

    const idsA = (await walk(storeAId, 50)).flatMap((p) => p.products.map((x) => x.id))
    const idsB = (await walk(storeBId, 50)).flatMap((p) => p.products.map((x) => x.id))

    expect(idsA).toContain(mine)
    expect(idsA).not.toContain(theirs)
    expect(idsB).toContain(theirs)
    expect(idsB).not.toContain(mine)
  })

  it('a cursor that belongs to another store does not leak rows of that store', async () => {
    const foreignCursor = await createProduct({ storeId: storeBId, name: 'Cursor Ajeno', variants: [{ sku: 'POC-FC-1' }] })

    const rows = await getPosOfflineCatalogData({ storeId: storeAId, cursor: foreignCursor, limit: 1000 })

    expect(rows.every((r) => r.id > foreignCursor)).toBe(true)
    const theirIds = (await prisma.product.findMany({ where: { storeId: storeBId }, select: { id: true } })).map((p) => p.id)
    for (const row of rows) expect(theirIds).not.toContain(row.id)
  })
})

describe('offline catalog: the cursor product disappears between two pages', () => {
  async function setup(prefix: string) {
    const ids: string[] = []
    for (let i = 0; i < 5; i += 1) {
      ids.push(await createProduct({ storeId: storeAId, name: `${prefix} ${i}`, variants: [{ sku: `${prefix}-${i}` }] }))
    }
    return ids
  }

  /** The ids of this test only, in order, out of a page that may include products of other tests. */
  function mine(page: Awaited<ReturnType<typeof getPosOfflineCatalogService>>, ids: string[]) {
    return page.products.map((p) => p.id).filter((id) => ids.includes(id))
  }

  it('deleted (soft) between pages: the next page still brings the following products', async () => {
    const ids = await setup('POC-DEL')
    const sorted = [...ids].sort()
    // Use the products of this test as the page boundary: ask a page that ends at the second one
    const cursor = sorted[1]

    await prisma.product.update({ where: { id: cursor }, data: { deletedAt: new Date() } })

    const page = await getPosOfflineCatalogService({ storeId: storeAId, cursor, limit: 1000 })

    expect(mine(page, ids)).toEqual(sorted.slice(2))
  })

  it('archived between pages: the next page still brings the following products', async () => {
    const ids = await setup('POC-ARC')
    const sorted = [...ids].sort()
    const cursor = sorted[1]

    await prisma.product.update({ where: { id: cursor }, data: { status: 'ARCHIVED' } })

    const page = await getPosOfflineCatalogService({ storeId: storeAId, cursor, limit: 1000 })

    expect(mine(page, ids)).toEqual(sorted.slice(2))
  })

  it('hard-deleted between pages: the next page still brings the following products', async () => {
    const ids = await setup('POC-HARD')
    const sorted = [...ids].sort()
    const cursor = sorted[1]

    await prisma.productVariant.deleteMany({ where: { productId: cursor, storeId: storeAId } })
    await prisma.product.deleteMany({ where: { id: cursor, storeId: storeAId } })

    const page = await getPosOfflineCatalogService({ storeId: storeAId, cursor, limit: 1000 })

    expect(mine(page, ids)).toEqual(sorted.slice(2))
  })

  it('a real walk that loses the product that closed page 1 still sees every remaining product', async () => {
    await setup('POC-WALK')
    const before = (await walk(storeAId, 2)).flatMap((p) => p.products.map((x) => x.id))
    expect(before.length).toBeGreaterThan(2)

    const first = await getPosOfflineCatalogService({ storeId: storeAId, cursor: null, limit: 2 })
    const cursor = first.nextCursor as string
    expect(cursor).toBe(first.products[1].id)
    // The product that closes page 1 is archived before page 2 is asked
    await prisma.product.updateMany({ where: { id: cursor, storeId: storeAId }, data: { status: 'ARCHIVED' } })

    const rest: string[] = []
    let next: string | null = cursor
    for (let guard = 0; guard < 20 && next; guard += 1) {
      const page: Awaited<ReturnType<typeof getPosOfflineCatalogService>> = await getPosOfflineCatalogService({
        storeId: storeAId,
        cursor: next,
        limit: 2,
      })
      rest.push(...page.products.map((p) => p.id))
      next = page.nextCursor
    }

    // Everything that followed the archived product is still there (the archived one itself is gone)
    expect(rest).toEqual(before.slice(2))
  })
})
