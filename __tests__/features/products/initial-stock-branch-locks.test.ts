/**
 * Opening stock locks the store's branches before picking one
 * (agent-os/audits/sales-bajo-sale-branch-locks.md, "Stock inicial")
 *
 * Creating a product with initial stock or an initial lote, duplicating one
 * and Lanzatito read the store's open branches inside their transaction, but
 * with a plain read: a branch close that committed between that read and the
 * INSERT left the stock (or the lote) in the closed branch, where nobody sees
 * or sells it. Now each takes every branch of the store FOR KEY SHARE, sorted
 * by id, as its first query, and decides with the open ones read under that
 * lock (lockOpenStoreBranchesForStockData): a close waits for it, or
 * committed first and its branch reads as closed.
 *
 * No database: `@/lib/prisma` is mocked with a fake transaction that records
 * every call, and the branch-locking query returns the rows each test sets.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'

const STORE_ID = 'store-1'
const PRODUCT_ID = 'product-1'
const CLOSED = new Date('2026-11-09T12:00:00Z')

/** Every call, in order: `model.method`, or `$queryRaw: <sql>`. */
let calls: string[] = []
/** The values of each `$queryRaw`, in order. */
let queryValues: unknown[][] = []
/** The store's branches, as the locking query reads them. */
let branchRows: Array<{ id: string; is_main: boolean; created_at: Date; deleted_at: Date | null }> = []
/** The `data` of every stock row and lote written. */
let stockRows: Array<Record<string, unknown>> = []
let batchRows: Array<Record<string, unknown>> = []

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg)
  return sql.replace(/\s+/g, ' ').trim()
}

function answer(model: string, method: string, args: { data?: unknown } | undefined): unknown {
  const key = `${model}.${method}`
  if (key === 'variantInventory.create') stockRows.push(args?.data as Record<string, unknown>)
  if (key === 'variantInventory.createMany') stockRows.push(...(args?.data as Array<Record<string, unknown>>))
  if (key === 'productBatch.create') batchRows.push(args?.data as Record<string, unknown>)
  if (key === 'product.create') return { id: PRODUCT_ID, name: 'Remera', storeId: STORE_ID }
  if (key === 'productVariant.create') return { id: 'variant-1', trackInventory: true, ...(args?.data as object) }
  if (key === 'productAttribute.create') return { id: 'attribute-1', values: [] }
  if (method === 'findMany') return []
  if (method === 'findFirst') return null
  return { count: 0 }
}

const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw') {
        return async (arg: unknown) => {
          const sql = sqlText(arg)
          calls.push(`$queryRaw: ${sql}`)
          queryValues.push((arg as { values: unknown[] }).values)
          return sql.includes('FROM branches') ? branchRows : []
        }
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async (args?: { data?: unknown }) => {
              calls.push(`${model}.${method}`)
              return answer(model, method, args)
            }
          },
        },
      )
    },
  },
)

const original = {
  id: 'original-product',
  storeId: STORE_ID,
  name: 'Remera',
  slug: 'remera',
  description: null,
  brand: null,
  isDigital: false,
  allowPromotions: true,
  trackInventory: true,
  seoTitle: null,
  seoDescription: null,
  urlSlug: null,
  ogImageUrl: null,
  attributes: [],
  images: [],
  digitalProduct: null,
  physicalProduct: null,
  variants: [
    {
      id: 'original-variant',
      sku: 'REMERA-M',
      price: 1000,
      cost: null,
      barcode: null,
      trackInventory: true,
      attributeValues: [],
      inventory: [] as Array<{ branchId: string; lowStockThreshold: number }>,
    },
  ],
}

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    product: {
      // duplicate reads the original; create re-reads the saved product at the end
      findUnique: async (args: { where: { id: string } }) =>
        args.where.id === original.id ? original : { id: PRODUCT_ID, variants: [], images: [], attributes: [] },
    },
  },
}))

const { createFullProductData } = await import('@/features/products/data/create-full-product.data')
const { duplicateFullProductData } = await import('@/features/products/data/duplicate-full-product.data')
const { createProductFromAiData } = await import('@/features/ai-assistant/data/create-product-from-ai.data')

async function rejectionOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise
    return null
  } catch (error) {
    return error as Error
  }
}

const branch = (id: string, isMain: boolean, deletedAt: Date | null = null, createdAt = new Date('2026-01-01')) => ({
  id,
  is_main: isMain,
  created_at: createdAt,
  deleted_at: deletedAt,
})

/** The first call must be the store's branches, all of them, sorted, FOR KEY SHARE. */
function expectBranchLockFirst() {
  expect(calls[0]).toBe(
    '$queryRaw: SELECT id, is_main, created_at, deleted_at FROM branches WHERE store_id = ? ORDER BY id FOR KEY SHARE',
  )
  expect(queryValues[0]).toEqual([STORE_ID])
  // nothing reads branches with a plain query any more
  expect(calls.some((call) => call.startsWith('branch.'))).toBe(false)
}

beforeEach(() => {
  calls = []
  queryValues = []
  branchRows = []
  stockRows = []
  batchRows = []
  original.variants[0].inventory = []
})

describe('create product', () => {
  const withInitialStock = {
    storeId: STORE_ID,
    basicInfo: { name: 'Remera', slug: 'remera' },
    variants: [{ sku: 'REMERA-M', price: 1000, initialStock: 5 }],
  }

  it('initial stock: locks the branches first and puts the stock in the open main branch', async () => {
    branchRows = [branch('branch-a', false), branch('branch-b', true)]

    await createFullProductData(withInitialStock as never)

    expectBranchLockFirst()
    expect(calls.indexOf('product.create')).toBeGreaterThan(0)
    expect(stockRows).toEqual([expect.objectContaining({ branchId: 'branch-b', quantity: 5 })])
  })

  it('initial stock: a main branch closed before the lock gets no stock row', async () => {
    branchRows = [branch('branch-a', false), branch('branch-b', true, CLOSED)]

    await createFullProductData(withInitialStock as never)

    expectBranchLockFirst()
    expect(stockRows).toEqual([])
  })

  it('initial lote: locks the branches first and writes the lote and its stock in that branch', async () => {
    branchRows = [branch('branch-a', true), branch('branch-b', false)]

    await createFullProductData({
      storeId: STORE_ID,
      basicInfo: { name: 'Yogur', slug: 'yogur', tracksExpiry: true },
      variants: [{ sku: 'YOGUR', price: 1000, initialBatch: { branchId: 'branch-b', quantity: 7, expiryDate: new Date('2027-01-01') } }],
    } as never)

    expectBranchLockFirst()
    expect(batchRows).toEqual([expect.objectContaining({ branchId: 'branch-b', quantity: 7 })])
    expect(stockRows).toEqual([expect.objectContaining({ branchId: 'branch-b', quantity: 7 })])
  })

  it('initial lote: a branch closed before the lock rejects with BRANCH_NOT_FOUND before anything is written', async () => {
    branchRows = [branch('branch-a', true), branch('branch-b', false, CLOSED)]

    const error = await rejectionOf(createFullProductData({
      storeId: STORE_ID,
      basicInfo: { name: 'Yogur', slug: 'yogur', tracksExpiry: true },
      variants: [{ sku: 'YOGUR', price: 1000, initialBatch: { branchId: 'branch-b', quantity: 7, expiryDate: new Date('2027-01-01') } }],
    } as never))

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    expectBranchLockFirst()
    expect(calls).toHaveLength(1)
  })

  it('initial lote: a branch of another store (not in the locked rows) rejects the same way', async () => {
    branchRows = [branch('branch-a', true)]

    const error = await rejectionOf(createFullProductData({
      storeId: STORE_ID,
      basicInfo: { name: 'Yogur', slug: 'yogur', tracksExpiry: true },
      variants: [{ sku: 'YOGUR', price: 1000, initialBatch: { branchId: 'other-store-branch', quantity: 7, expiryDate: new Date('2027-01-01') } }],
    } as never))

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    expect(calls).toHaveLength(1)
  })

  it('no opening stock: takes no branch lock', async () => {
    await createFullProductData({
      storeId: STORE_ID,
      basicInfo: { name: 'Remera', slug: 'remera' },
      variants: [{ sku: 'REMERA-M', price: 1000 }],
    } as never)

    expect(calls.some((call) => call.includes('FROM branches'))).toBe(false)
    expect(stockRows).toEqual([])
  })
})

describe('duplicate product', () => {
  it('locks the branches first and copies stock rows only in the branches open under the lock', async () => {
    original.variants[0].inventory = [
      { branchId: 'branch-a', lowStockThreshold: 3 },
      { branchId: 'branch-b', lowStockThreshold: 4 },
    ]
    branchRows = [branch('branch-a', true), branch('branch-b', false, CLOSED)]

    await duplicateFullProductData(original.id, STORE_ID)

    expectBranchLockFirst()
    expect(stockRows).toEqual([expect.objectContaining({ branchId: 'branch-a', quantity: 0, lowStockThreshold: 3 })])
  })

  it('an original without stock rows takes no branch lock', async () => {
    await duplicateFullProductData(original.id, STORE_ID)

    expect(calls.some((call) => call.includes('FROM branches'))).toBe(false)
    expect(stockRows).toEqual([])
  })
})

describe('Lanzatito', () => {
  it('locks the branches first and puts the stock in the open main branch', async () => {
    branchRows = [branch('branch-a', false), branch('branch-b', true)]

    const result = await createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3 } as never)

    expectBranchLockFirst()
    expect(stockRows).toEqual([expect.objectContaining({ branchId: 'branch-b', quantity: 3 })])
    expect(result.stock).toBe(3)
  })

  it('main branch closed before the lock: the oldest open branch', async () => {
    branchRows = [
      branch('branch-a', true, CLOSED),
      branch('branch-b', false, null, new Date('2026-03-01')),
      branch('branch-c', false, null, new Date('2026-02-01')),
    ]

    await createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3 } as never)

    expect(stockRows).toEqual([expect.objectContaining({ branchId: 'branch-c' })])
  })

  it('every branch closed: no stock row, stock 0', async () => {
    branchRows = [branch('branch-a', true, CLOSED)]

    const result = await createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3 } as never)

    expect(stockRows).toEqual([])
    expect(result.stock).toBe(0)
  })

  it('puts the stock in the branch the owner chose, even if it is not the main one', async () => {
    branchRows = [branch('branch-a', false), branch('branch-b', true)]

    await createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3, branchId: 'branch-a' } as never)

    expectBranchLockFirst()
    expect(stockRows).toEqual([expect.objectContaining({ branchId: 'branch-a', quantity: 3 })])
  })

  it('a chosen branch that is closed (or not of the store) fails and writes no stock', async () => {
    branchRows = [branch('branch-a', true), branch('branch-b', false, CLOSED)]

    await expect(
      createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3, branchId: 'branch-b' } as never),
    ).rejects.toThrow('La sucursal elegida no existe o no está abierta')
    await expect(
      createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3, branchId: 'other-store-branch' } as never),
    ).rejects.toThrow('La sucursal elegida no existe o no está abierta')

    expect(stockRows).toEqual([])
  })
})
