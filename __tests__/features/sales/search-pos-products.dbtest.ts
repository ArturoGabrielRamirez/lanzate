/**
 * searchPosProductsData / searchPosProductsService - DB Tests (POS fast load, stage 6)
 *
 * Against a throwaway database (bun run test:db search-pos-products):
 * - Same `where` as the product list: the ids found are the ones
 *   buildBaseProductWhere finds (name, description, slug, sku, barcode,
 *   case-insensitive).
 * - Only ACTIVE products: DRAFT, ARCHIVED and deleted (deletedAt) are out.
 * - A deleted variant is out of the variants of a found product, and a SKU
 *   that only a deleted variant has does not find the product.
 * - Page of 20, newest first.
 * - A product of another store never shows, not even with the same text.
 * - rawBranchStock: with a branch only that branch; without a branch every
 *   branch that is not deleted (a deleted branch never counts).
 * - The service: sellable stock of the branch; a branch of another store
 *   makes the stock part fail and the result falls back to `stock: null`.
 * Rows are created under their own owner and stores, and cleaned by store id
 * (always filtered by store).
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { buildBaseProductWhere } from '@/features/products/utils/build-product-where'
import { searchPosProductsData } from '@/features/sales/data/search-pos-products.data'
import { searchPosProductsService } from '@/features/sales/services/search-pos-products.service'
import { prisma } from '@/lib/prisma'

import type { ProductStatus } from '@prisma/client'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'search-pos-products-owner@example.com'

let storeAId: string
let storeBId: string
let mainAId: string
let secondAId: string
let deletedAId: string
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
  description?: string
  deletedAt?: Date | null
  createdAt?: Date
  variants?: Array<{
    sku: string
    barcode?: string
    deletedAt?: Date | null
    stock?: Array<{ branchId: string; quantity: number }>
  }>
}) {
  seq += 1
  const product = await prisma.product.create({
    data: {
      storeId: params.storeId,
      name: params.name,
      slug: `spp-slug-${seq}-${Math.random().toString(36).slice(2, 8)}`,
      description: params.description ?? null,
      status: params.status ?? 'ACTIVE',
      deletedAt: params.deletedAt ?? null,
      ...(params.createdAt ? { createdAt: params.createdAt } : {}),
    },
  })
  const variantIds: string[] = []
  for (const v of params.variants ?? [{ sku: `SPP-AUTO-${seq}` }]) {
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        storeId: params.storeId,
        sku: v.sku,
        barcode: v.barcode ?? null,
        price: 1000,
        deletedAt: v.deletedAt ?? null,
      },
    })
    variantIds.push(variant.id)
    for (const s of v.stock ?? []) {
      await prisma.variantInventory.create({ data: { variantId: variant.id, branchId: s.branchId, quantity: s.quantity } })
    }
  }
  return { productId: product.id, variantIds }
}

async function searchIds(search: string, storeId = storeAId, branchId: string | null = null) {
  const rows = await searchPosProductsData({ storeId, branchId, search })
  return rows.map((r) => r.id)
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'search-pos-products-owner', supabaseId: 'search-pos-products-owner' },
  })
  const storeA = await prisma.store.create({ data: { name: 'Busqueda A', subdomain: 'search-pos-a', ownerId: owner.id } })
  const storeB = await prisma.store.create({ data: { name: 'Busqueda B', subdomain: 'search-pos-b', ownerId: owner.id } })
  storeAId = storeA.id
  storeBId = storeB.id
  mainAId = (await prisma.branch.create({ data: { name: 'Principal A', isMain: true, storeId: storeAId } })).id
  secondAId = (await prisma.branch.create({ data: { name: 'Segunda A', storeId: storeAId } })).id
  deletedAId = (await prisma.branch.create({ data: { name: 'Cerrada A', storeId: storeAId, deletedAt: new Date() } })).id
  mainBId = (await prisma.branch.create({ data: { name: 'Principal B', isMain: true, storeId: storeBId } })).id
})

afterAll(async () => {
  await cleanup()
})

describe('searchPosProductsData: what is found', () => {
  it('finds by name, description, slug, sku and barcode, ignoring case, like the product list', async () => {
    const byName = await createProduct({ storeId: storeAId, name: 'Zapatilla Quimera', variants: [{ sku: 'SPP-Q-1' }] })
    const byDescription = await createProduct({
      storeId: storeAId,
      name: 'Otra cosa',
      description: 'con detalle Quimerico',
      variants: [{ sku: 'SPP-Q-2' }],
    })
    const bySku = await createProduct({ storeId: storeAId, name: 'Sin match 1', variants: [{ sku: 'SPP-QUIMSKU-3' }] })
    const byBarcode = await createProduct({
      storeId: storeAId,
      name: 'Sin match 2',
      variants: [{ sku: 'SPP-Q-4', barcode: '7790QUIMBAR' }],
    })
    const none = await createProduct({ storeId: storeAId, name: 'Nada que ver', variants: [{ sku: 'SPP-Q-5' }] })

    const ids = await searchIds('quim')
    expect(ids).toContain(byName.productId)
    expect(ids).toContain(byDescription.productId)
    expect(ids).toContain(bySku.productId)
    expect(ids).toContain(byBarcode.productId)
    expect(ids).not.toContain(none.productId)

    // Same ids as the product list's where (no attributes), ACTIVE
    const listIds = (
      await prisma.product.findMany({
        where: buildBaseProductWhere({ storeId: storeAId, status: 'ACTIVE', search: 'quim' }),
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: { id: true },
      })
    ).map((p) => p.id)
    expect(ids).toEqual(listIds)

    // By slug (the slug has a unique, searchable part)
    const slugRow = await prisma.product.findUniqueOrThrow({ where: { id: none.productId }, select: { slug: true } })
    expect(await searchIds(slugRow.slug.toUpperCase())).toEqual([none.productId])
  })

  it('only ACTIVE: DRAFT, ARCHIVED and deleted products are out', async () => {
    const active = await createProduct({ storeId: storeAId, name: 'Estado Visible', variants: [{ sku: 'SPP-E-1' }] })
    const draft = await createProduct({ storeId: storeAId, name: 'Estado Borrador', status: 'DRAFT', variants: [{ sku: 'SPP-E-2' }] })
    const archived = await createProduct({ storeId: storeAId, name: 'Estado Archivado', status: 'ARCHIVED', variants: [{ sku: 'SPP-E-3' }] })
    const deleted = await createProduct({
      storeId: storeAId,
      name: 'Estado Eliminado',
      status: 'ARCHIVED',
      deletedAt: new Date(),
      variants: [{ sku: 'SPP-E-4' }],
    })

    const ids = await searchIds('Estado ')
    expect(ids).toContain(active.productId)
    expect(ids).not.toContain(draft.productId)
    expect(ids).not.toContain(archived.productId)
    expect(ids).not.toContain(deleted.productId)
  })

  it('a deleted variant is out of the variants, and its SKU does not find the product', async () => {
    const created = await createProduct({
      storeId: storeAId,
      name: 'Variantes Mixtas',
      variants: [{ sku: 'SPP-V-LIVE' }, { sku: 'SPP-V-GONE', deletedAt: new Date() }],
    })

    const rows = await searchPosProductsData({ storeId: storeAId, branchId: null, search: 'Variantes Mixtas' })
    const row = rows.find((r) => r.id === created.productId)
    expect(row?.variants.map((v) => v.sku)).toEqual(['SPP-V-LIVE'])

    // Only the deleted variant has this SKU and the name does not match
    expect(await searchIds('SPP-V-GONE')).not.toContain(created.productId)
  })

  it('a product of another store never shows, even with the same text and the same SKU', async () => {
    const mine = await createProduct({ storeId: storeAId, name: 'Ajeno Compartido', variants: [{ sku: 'SPP-X-1' }] })
    const theirs = await createProduct({ storeId: storeBId, name: 'Ajeno Compartido', variants: [{ sku: 'SPP-X-1' }] })

    const idsA = await searchIds('Ajeno Compartido', storeAId)
    const idsB = await searchIds('Ajeno Compartido', storeBId)

    expect(idsA).toEqual([mine.productId])
    expect(idsB).toEqual([theirs.productId])
  })

  it('returns at most 20, newest first', async () => {
    const base = Date.now()
    const created: string[] = []
    for (let i = 0; i < 23; i += 1) {
      const p = await createProduct({
        storeId: storeAId,
        name: `Paginado ${String(i).padStart(2, '0')}`,
        createdAt: new Date(base + i * 1000),
        variants: [{ sku: `SPP-PAG-${i}` }],
      })
      created.push(p.productId)
    }

    const ids = await searchIds('Paginado ')

    expect(ids).toHaveLength(20)
    expect(ids).toEqual(created.slice(3).reverse())
  })
})

describe('searchPosProductsData: rawBranchStock', () => {
  async function stockProduct(name: string) {
    return createProduct({
      storeId: storeAId,
      name,
      variants: [
        {
          sku: `SPP-S-${name.replace(/\s/g, '')}`,
          stock: [
            { branchId: mainAId, quantity: 5 },
            { branchId: secondAId, quantity: 7 },
            { branchId: deletedAId, quantity: 100 },
          ],
        },
      ],
    })
  }

  function sum(rows: Awaited<ReturnType<typeof searchPosProductsData>>, productId: string) {
    const row = rows.find((r) => r.id === productId)
    return row?.variants[0].inventory.reduce((acc, inv) => acc + inv.quantity, 0)
  }

  it('with a branch: only that branch', async () => {
    const p = await stockProduct('Stock Sucursal Elegida')

    const rows = await searchPosProductsData({ storeId: storeAId, branchId: secondAId, search: 'Stock Sucursal Elegida' })

    expect(sum(rows, p.productId)).toBe(7)
  })

  it('without a branch: every branch that is not deleted (the deleted one never counts)', async () => {
    const p = await stockProduct('Stock Sin Sucursal')

    const rows = await searchPosProductsData({ storeId: storeAId, branchId: null, search: 'Stock Sin Sucursal' })

    expect(sum(rows, p.productId)).toBe(12)
  })

  it('with a deleted branch: nothing (a closed branch never counts)', async () => {
    const p = await stockProduct('Stock Sucursal Cerrada')

    const rows = await searchPosProductsData({ storeId: storeAId, branchId: deletedAId, search: 'Stock Sucursal Cerrada' })

    expect(sum(rows, p.productId)).toBe(0)
  })

  it('with a branch of another store: 0 (no stock of ours is read)', async () => {
    const p = await stockProduct('Stock Sucursal Ajena')

    const rows = await searchPosProductsData({ storeId: storeAId, branchId: mainBId, search: 'Stock Sucursal Ajena' })

    expect(sum(rows, p.productId)).toBe(0)
  })
})

describe('searchPosProductsService with real data', () => {
  it('with the store branch: sellable stock; with a branch of another store: stock null and raw stock', async () => {
    const p = await createProduct({
      storeId: storeAId,
      name: 'Servicio Real',
      variants: [{ sku: 'SPP-SVC-1', stock: [{ branchId: mainAId, quantity: 9 }] }],
    })

    const own = await searchPosProductsService({ storeId: storeAId, branchId: mainAId, query: 'Servicio Real' })
    const ownVariant = own.find((x) => x.id === p.productId)?.variants[0]
    expect(ownVariant?.stock).toMatchObject({ tracked: true, available: 9 })
    expect(ownVariant?.campaign).toBeNull()
    expect(ownVariant?.price).toBe(1000)

    const foreign = await searchPosProductsService({ storeId: storeAId, branchId: mainBId, query: 'Servicio Real' })
    const foreignVariant = foreign.find((x) => x.id === p.productId)?.variants[0]
    expect(foreignVariant?.stock).toBeNull()
    expect(foreignVariant?.rawBranchStock).toBe(0)
  })

  it('without a branch: stock null and raw stock of every open branch', async () => {
    const p = await createProduct({
      storeId: storeAId,
      name: 'Servicio Sin Sucursal',
      variants: [{ sku: 'SPP-SVC-2', stock: [{ branchId: mainAId, quantity: 3 }, { branchId: secondAId, quantity: 4 }] }],
    })

    const result = await searchPosProductsService({ storeId: storeAId, branchId: null, query: 'Servicio Sin Sucursal' })
    const variant = result.find((x) => x.id === p.productId)?.variants[0]

    expect(variant?.stock).toBeNull()
    expect(variant?.rawBranchStock).toBe(7)
  })

  it('a long text whose 100th character is a space finds the product by its prefix (no trailing space in the ILIKE)', async () => {
    const name = 'Largo Prefijo Unico'
    const p = await createProduct({ storeId: storeAId, name, variants: [{ sku: 'SPP-LONG-1' }] })
    // The first 100 characters are the name plus spaces; the rest is cut and the end trimmed
    const query = `${name}${' '.repeat(100 - name.length)}${'x'.repeat(50)}`
    expect(query[99]).toBe(' ')

    const result = await searchPosProductsService({ storeId: storeAId, branchId: null, query })

    expect(result.map((x) => x.id)).toContain(p.productId)
  })
})
