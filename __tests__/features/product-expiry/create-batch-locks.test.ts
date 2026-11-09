/**
 * Loading a lot waits for a delete or an archive of its product or variant
 * (agent-os/audits/sales-bajo-product-delete-lots-and-batch-lock.md)
 *
 * createBatchService used to read the variant without a lock and only check
 * the product outside the transaction: a variant archived (or a product
 * deleted) right between that read and the INSERT left a lot, and its stock,
 * on something nobody can sell. Without a variantId and with no live variant
 * it even created a lot with no variant at all.
 *
 * Now, inside the transaction: the branch FOR KEY SHARE (first, like every
 * stock writer — sales-bajo-stock-lock-order.md), then the product
 * FOR KEY SHARE, then the variant FOR KEY SHARE, then the stock row, then the
 * lot — the same order as deleting a product or archiving a variant. A
 * deleted product or an archived variant is rejected with
 * BATCH_TARGET_DELETED, and no lot is ever created without a variant.
 *
 * The branch is read again under its lock (sales-bajo-sale-branch-locks.md):
 * the service found it open outside the transaction, but a close that
 * committed in between would leave the lot, and its stock, in a closed branch.
 * Rejected with BATCH_BRANCH_CLOSED.
 *
 * No database: `@/features/core` is mocked (mockBarrelExports) and the
 * transaction is a fake that records every call, so nothing here reaches the
 * database in `.env`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'

const STORE_ID = 'store-1'
const PRODUCT_ID = 'product-1'
const VARIANT_ID = 'variant-1'
const DEFAULT_VARIANT_ID = 'variant-oldest'
const BRANCH_ID = 'branch-1'

/** Every call, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = []
/** The values of each `$queryRaw`, in order. */
let queryValues: unknown[][] = []
/** What the transaction sees under lock. */
let state: {
  branchRow: { deleted_at: Date | null } | null
  productRow: { deleted_at: Date | null } | null
  variantRow: { id: string; deleted_at: Date | null } | null
  defaultVariantRow: { id: string } | null
}
/** The product as the read outside the transaction finds it. */
let outsideProductDeletedAt: Date | null = null

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg)
  return sql.replace(/\s+/g, ' ').trim()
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
          if (sql.includes('SELECT deleted_at FROM branches')) return state.branchRow ? [state.branchRow] : []
          if (sql.includes('FROM branches')) return []
          if (sql.includes('FROM products')) return state.productRow ? [state.productRow] : []
          if (sql.includes('FROM product_variants') && sql.includes('LIMIT 1')) {
            return state.defaultVariantRow ? [state.defaultVariantRow] : []
          }
          if (sql.includes('FROM product_variants')) return state.variantRow ? [state.variantRow] : []
          return [{ variant_id: VARIANT_ID, branch_id: BRANCH_ID, quantity: 2 }]
        }
      }
      if (model === '$executeRaw') {
        return async (arg: unknown) => {
          calls.push(`$executeRaw: ${sqlText(arg)}`)
          return 1
        }
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async (args: { data?: Record<string, unknown> }) => {
              calls.push(`${model}.${method}`)
              if (model === 'productBatch' && method === 'create') {
                return { id: 'lot-new', ...args.data, createdAt: new Date(), updatedAt: new Date() }
              }
              return { count: 0 }
            }
          },
        },
      )
    },
  },
)

mock.module('@/features/core', () =>
  mockBarrelExports('features/core/index.ts', {
    prisma: {
      product: {
        findUnique: async () => ({
          id: PRODUCT_ID,
          tracksExpiry: true,
          expiryAlertDaysOverride: null,
          deletedAt: outsideProductDeletedAt,
        }),
      },
      branch: { findUnique: async () => ({ id: BRANCH_ID }) },
      storeAlertSettings: { findUnique: async () => null },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    },
  }),
)

const { createBatchService } = await import('@/features/product-expiry/services/create-batch.service')

function createBatch(variantId: string | null) {
  return createBatchService({
    storeId: STORE_ID,
    productId: PRODUCT_ID,
    variantId,
    branchId: BRANCH_ID,
    quantity: 5,
    expiryDate: new Date('2030-01-01'),
    receivedAt: new Date(),
    createdByUserId: 'user-1',
  })
}

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

const PRODUCT_LOCK = /^\$queryRaw: SELECT deleted_at FROM products WHERE id = \? AND store_id = \? FOR KEY SHARE$/
const VARIANT_LOCK = /^\$queryRaw: SELECT id, deleted_at FROM product_variants WHERE id = \? AND product_id = \? FOR KEY SHARE$/
const DEFAULT_VARIANT_LOCK = /^\$queryRaw: SELECT id FROM product_variants WHERE product_id = \? AND deleted_at IS NULL ORDER BY created_at, id LIMIT 1 FOR KEY SHARE$/
const STOCK_LOCK = /^\$queryRaw: SELECT .* FROM variant_inventory .* FOR UPDATE$/
const OPEN_BRANCH_LOCK = /^\$queryRaw: SELECT deleted_at FROM branches WHERE id = \? FOR KEY SHARE$/
const BRANCH_LOCK = /^\$queryRaw: SELECT id FROM branches WHERE id IN \(\?\) ORDER BY id FOR KEY SHARE$/
const STOCK_ROW_VARIANT_LOCK = /^\$queryRaw: SELECT id FROM product_variants WHERE id = \? FOR KEY SHARE$/

function isWrite(call: string): boolean {
  return (
    call === 'productBatch.create' ||
    call === 'variantInventory.createMany' ||
    /^inventoryMovement\.create/.test(call) ||
    /^\$executeRaw: /.test(call)
  )
}

beforeEach(() => {
  calls = []
  queryValues = []
  outsideProductDeletedAt = null
  state = {
    branchRow: { deleted_at: null },
    productRow: { deleted_at: null },
    variantRow: { id: VARIANT_ID, deleted_at: null },
    defaultVariantRow: { id: DEFAULT_VARIANT_ID },
  }
})

describe('createBatchService: product and variant locked before the lot', () => {
  it('locks branch → product → variant → stock row, then creates the lot and moves stock', async () => {
    const batch = await createBatch(VARIANT_ID)

    expect(calls[0]).toMatch(OPEN_BRANCH_LOCK)
    expect(queryValues[0]).toEqual([BRANCH_ID])
    expect(calls[1]).toMatch(PRODUCT_LOCK)
    expect(queryValues[1]).toEqual([PRODUCT_ID, STORE_ID])
    expect(calls[2]).toMatch(VARIANT_LOCK)
    expect(queryValues[2]).toEqual([VARIANT_ID, PRODUCT_ID])
    // lockBatchStockRowData takes the branch and the variant again (already held: no wait)
    expect(calls[3]).toMatch(BRANCH_LOCK)
    expect(calls[4]).toMatch(STOCK_ROW_VARIANT_LOCK)
    expect(calls[5]).toBe('variantInventory.createMany')
    expect(calls[6]).toMatch(STOCK_LOCK)
    expect(calls[7]).toBe('productBatch.create')
    expect(calls).toContain('inventoryMovement.create')
    expect(batch.variantId).toBe(VARIANT_ID)
  })

  it('a product already deleted: BATCH_TARGET_DELETED before the transaction, nothing written', async () => {
    outsideProductDeletedAt = new Date()
    const error = await rejectionOf(createBatch(VARIANT_ID))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED)
    expect(calls).toEqual([])
  })

  it('a product deleted in the meantime: BATCH_TARGET_DELETED, nothing written', async () => {
    state.productRow = { deleted_at: new Date() }
    const error = await rejectionOf(createBatch(VARIANT_ID))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED)
    expect(calls.some(isWrite)).toBe(false)
  })

  it('a product hard-deleted in the meantime (row gone): BATCH_TARGET_DELETED, nothing written', async () => {
    state.productRow = null
    const error = await rejectionOf(createBatch(VARIANT_ID))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED)
    expect(calls.some(isWrite)).toBe(false)
  })

  it('a variant archived in the meantime: BATCH_TARGET_DELETED, nothing written', async () => {
    state.variantRow = { id: VARIANT_ID, deleted_at: new Date() }
    const error = await rejectionOf(createBatch(VARIANT_ID))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED)
    expect(calls.some(isWrite)).toBe(false)
  })

  it('a variant that is not one of this product\'s: BATCH_NOT_FOUND, nothing written', async () => {
    state.variantRow = null
    const error = await rejectionOf(createBatch('variant-elsewhere'))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND)
    expect(calls.some(isWrite)).toBe(false)
  })

  it('without a variantId: the oldest live variant, locked, gets the lot', async () => {
    const batch = await createBatch(null)

    expect(calls[0]).toMatch(OPEN_BRANCH_LOCK)
    expect(calls[1]).toMatch(PRODUCT_LOCK)
    expect(calls[2]).toMatch(DEFAULT_VARIANT_LOCK)
    expect(queryValues[2]).toEqual([PRODUCT_ID])
    expect(calls[6]).toMatch(STOCK_LOCK)
    expect(batch.variantId).toBe(DEFAULT_VARIANT_ID)
  })

  it('without a variantId and no live variant: BATCH_TARGET_DELETED, never a lot without a variant', async () => {
    state.defaultVariantRow = null
    const error = await rejectionOf(createBatch(null))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED)
    expect(calls).not.toContain('productBatch.create')
    expect(calls.some(isWrite)).toBe(false)
  })
})

describe('createBatchService: the branch, re-read under its lock', () => {
  it('a branch closed between the read outside and the lock: BATCH_BRANCH_CLOSED, nothing locked after it, nothing written', async () => {
    state.branchRow = { deleted_at: new Date() }
    const error = await rejectionOf(createBatch(VARIANT_ID))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatch(OPEN_BRANCH_LOCK)
    expect(calls.some(isWrite)).toBe(false)
  })

  it('a branch row gone: BATCH_BRANCH_CLOSED, nothing written', async () => {
    state.branchRow = null
    const error = await rejectionOf(createBatch(VARIANT_ID))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED)
    expect(calls.some(isWrite)).toBe(false)
  })
})
