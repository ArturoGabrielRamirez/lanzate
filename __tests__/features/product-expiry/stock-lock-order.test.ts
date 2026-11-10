/**
 * Lot operations take the branch, then the variant, then the stock row
 * (agent-os/audits/sales-bajo-stock-lock-order.md)
 *
 * Transferring stock and closing a branch lock the branch FOR UPDATE and then
 * the stock rows; archiving a variant or deleting its product lock the
 * variant FOR UPDATE and then the stock rows. The lot operations used to lock
 * the stock row first and ask for the branch and the variant only when
 * inserting the movement or the lot (through their foreign keys): the
 * opposite order, so each pair could wait on each other (deadlock).
 *
 * Now lockBatchStockRowData — the first step of loading a lot as untracked
 * stock ("Cargar como lote"), reconciling stock to lots, resolving a supplier
 * claim, approving, and reporting/editing/rejecting a report — takes the
 * branch FOR KEY SHARE, then the variant FOR KEY SHARE, then the stock row.
 * Resolving a claim also re-reads where the lot is under the branch lock
 * (1054): a lot moved by a branch close in the meantime is rejected.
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
const BRANCH_ID = 'branch-1'
const BATCH_ID = 'lot-1'

/** Every call, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = []
/** The values of each `$queryRaw`, in order. */
let queryValues: unknown[][] = []
/** Stock of the row, and units in lots. */
let stock = 10
let lots = 4
/** The lot, as re-read inside the transaction. */
let lotNow: { variantId: string | null; branchId: string; branch: { deletedAt: Date | null } }

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg)
  return sql.replace(/\s+/g, ' ').trim()
}

function answer(model: string, method: string, args: { data?: Record<string, unknown>; select?: Record<string, unknown> }): unknown {
  const key = `${model}.${method}`
  if (key === 'productBatch.aggregate') return { _sum: { quantity: lots } }
  if (key === 'productBatch.findUniqueOrThrow') {
    // The location re-read (lockBatchLocationData) or the hold re-read (resolve)
    if (args.select && 'branchId' in args.select) return lotNow
    return { holdStatus: 'PENDING_CREDIT', quantity: 5 }
  }
  if (key === 'productBatch.create') return { id: 'lot-new', ...args.data, createdAt: new Date(), updatedAt: new Date() }
  if (key === 'productBatch.update') return { id: BATCH_ID }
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
          if (sql.includes('FROM variant_inventory') && sql.includes('FOR UPDATE')) {
            return [{ variant_id: VARIANT_ID, branch_id: BRANCH_ID, quantity: stock }]
          }
          return []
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
            return async (args: { data?: Record<string, unknown>; select?: Record<string, unknown> } = {}) => {
              calls.push(`${model}.${method}`)
              return answer(model, method, args)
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
      // resolveBatchHoldService's read outside the transaction
      productBatch: { findUnique: async () => ({ variantId: VARIANT_ID, branchId: BRANCH_ID }) },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    },
  }),
)
mock.module('@/features/product-expiry/services/find-expiry-variant-branch.service', () => ({
  findExpiryVariantBranchService: async () => PRODUCT_ID,
}))

const { lockBatchStockRowData } = await import('@/features/product-expiry/data/lock-batch-stock-row.data')
const { declareUntrackedStockService } = await import('@/features/product-expiry/services/declare-untracked-stock.service')
const { reconcileStockToLotsService } = await import('@/features/product-expiry/services/reconcile-stock-to-lots.service')
const { resolveBatchHoldService } = await import('@/features/product-expiry/services/resolve-batch-hold.service')

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

const BRANCH_LOCK = /^\$queryRaw: SELECT id FROM branches WHERE id IN \(\?\) ORDER BY id FOR KEY SHARE$/
const VARIANT_LOCK = /^\$queryRaw: SELECT id FROM product_variants WHERE id = \? FOR KEY SHARE$/
const STOCK_LOCK = /^\$queryRaw: SELECT .* FROM variant_inventory .* FOR UPDATE$/

/** branch → variant → (row created at 0 if missing) → stock row, starting at `from`. */
function expectBranchVariantStock(from: number) {
  expect(calls[from]).toMatch(BRANCH_LOCK)
  expect(calls[from + 1]).toMatch(VARIANT_LOCK)
  expect(calls[from + 2]).toBe('variantInventory.createMany')
  expect(calls[from + 3]).toMatch(STOCK_LOCK)
}

beforeEach(() => {
  calls = []
  queryValues = []
  stock = 10
  lots = 4
  lotNow = { variantId: VARIANT_ID, branchId: BRANCH_ID, branch: { deletedAt: null } }
})

describe('lockBatchStockRowData: branch → variant → stock row', () => {
  it('locks the branch FOR KEY SHARE, then the variant FOR KEY SHARE, then the stock row, and returns its quantity', async () => {
    const quantity = await lockBatchStockRowData(fakeTx as never, VARIANT_ID, BRANCH_ID)

    expect(calls).toHaveLength(4)
    expectBranchVariantStock(0)
    expect(queryValues[0]).toEqual([BRANCH_ID])
    expect(queryValues[1]).toEqual([VARIANT_ID])
    expect(quantity).toBe(10)
  })
})

describe('"Cargar como lote" (declareUntrackedStockService): no deadlock with an archive', () => {
  it('locks branch → variant → stock row before reading the lots and creating the lot', async () => {
    await declareUntrackedStockService({
      storeId: STORE_ID,
      variantId: VARIANT_ID,
      branchId: BRANCH_ID,
      quantity: 3,
      expiryDate: new Date('2030-01-01'),
      createdByUserId: 'user-1',
    })

    expectBranchVariantStock(0)
    expect(calls[4]).toBe('productBatch.aggregate')
    expect(calls[5]).toBe('productBatch.create')
  })

  it('after an archive took the stock to 0: STOCK_LOT_GAP_CHANGED, no lot', async () => {
    stock = 0
    lots = 0
    const error = await rejectionOf(
      declareUntrackedStockService({
        storeId: STORE_ID,
        variantId: VARIANT_ID,
        branchId: BRANCH_ID,
        quantity: 3,
        expiryDate: new Date('2030-01-01'),
        createdByUserId: 'user-1',
      }),
    )

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED)
    expect(calls).not.toContain('productBatch.create')
  })
})

describe('"Igualar el stock a los lotes" (reconcileStockToLotsService)', () => {
  it('locks branch → variant → stock row before reading the lots and writing the movement', async () => {
    await reconcileStockToLotsService({
      storeId: STORE_ID,
      variantId: VARIANT_ID,
      branchId: BRANCH_ID,
      expectedStock: 10,
      expectedLots: 4,
      createdByUserId: 'user-1',
    })

    expectBranchVariantStock(0)
    expect(calls[4]).toBe('productBatch.aggregate')
    expect(calls).toContain('inventoryMovement.create')
    expect(calls.indexOf('inventoryMovement.create')).toBeGreaterThan(3)
  })
})

describe('resolving a supplier claim (resolveBatchHoldService)', () => {
  it('locks the branch, re-reads where the lot is, then variant → stock row, then the lot and the movement', async () => {
    await resolveBatchHoldService({
      batchId: BATCH_ID,
      storeId: STORE_ID,
      isOwnerOrAdmin: true,
      creditedQuantity: 2,
      resolvedByUserId: 'user-1',
    })

    expect(calls[0]).toMatch(BRANCH_LOCK)
    expect(calls[1]).toBe('productBatch.findUniqueOrThrow')
    // lockBatchStockRowData takes the branch again (already held: it doesn't wait)
    expectBranchVariantStock(2)
    expect(calls[6]).toBe('productBatch.findUniqueOrThrow')
    expect(calls).toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('productBatch.update')
  })

  it('a lot moved to another branch by a branch close in the meantime: BATCH_MOVED_MEANWHILE, no stock touched (1054)', async () => {
    lotNow = { variantId: VARIANT_ID, branchId: 'branch-destination', branch: { deletedAt: null } }
    const error = await rejectionOf(
      resolveBatchHoldService({ batchId: BATCH_ID, storeId: STORE_ID, isOwnerOrAdmin: true, creditedQuantity: 2 }),
    )

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_MOVED_MEANWHILE)
    expect(calls).toHaveLength(2)
    expect(calls[0]).toMatch(BRANCH_LOCK)
    expect(calls[1]).toBe('productBatch.findUniqueOrThrow')
  })
})
