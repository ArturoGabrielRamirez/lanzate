/**
 * Approving a lot report locks the stock row before touching the lot
 * (sales-full-audit-2026-10-28.md, bajo de Lotes "deadlock entre aprobar un
 * lote y vender"; agent-os/audits/sales-bajo-batch-approval-deadlock.md)
 *
 * A sale locks the variant × branch stock row FOR UPDATE and only then
 * changes lots (deductOrderStockData). Before A10 the approval did the
 * opposite — it changed the lot first and locked the stock row afterwards to
 * resync it — so an approval and a sale on the same variant could wait on
 * each other (deadlock). Since A10 the approval's first lock is that same
 * stock row (lockBatchStockRowData), and that closes the cycle.
 *
 * This pins that order for the five report types with a fake transaction that
 * records every call: before the `SELECT … FROM variant_inventory … FOR
 * UPDATE` there is only the branch lock, the re-read of where the lot is, the
 * variant lock and the `createMany` that makes sure the row exists, and every
 * read of the report or the lot's quantity, and every write of the lot, the
 * report, stock or its movements comes after it. With the order from before
 * A10 it fails.
 *
 * And the order of every stock writer (sales-bajo-stock-lock-order.md):
 * branch FOR KEY SHARE → variant FOR KEY SHARE → stock row, so a transfer or
 * a branch close (branch FOR UPDATE → stock) can't deadlock with it; plus the
 * re-check under the branch lock of the lot's variant and branch, read outside
 * the transaction (1054): a lot moved by a branch close in the meantime
 * rejects with BATCH_MOVED_MEANWHILE, a closed branch with BATCH_BRANCH_ARCHIVED.
 *
 * No database: `@/features/core` is mocked (mockBarrelExports), so nothing
 * here reaches the database in `.env`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'

const VARIANT_ID = 'variant-1'
const BRANCH_ID = 'branch-1'
const BATCH_ID = 'lot-1'
const STORE_ID = 'store-1'
const ADJUSTMENT_ID = 'report-1'

/** Every call the approval makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = []
let reportType = 'PERDIDA_TOTAL'
/** The lot's variant as the read outside the transaction finds it. */
let outsideVariantId: string | null = VARIANT_ID
/** Where the lot is when re-read under the branch lock. */
let lotNow: { variantId: string | null; branchId: string; branch: { deletedAt: Date | null } }

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg)
  return sql.replace(/\s+/g, ' ').trim()
}

/** Minimal answers for the calls the approval makes inside its transaction. */
function answer(model: string, method: string): unknown {
  const key = `${model}.${method}`
  if (key === 'variantInventory.createMany') return { count: 0 }
  if (key === 'productBatch.findUniqueOrThrow') return lotNow
  if (key === 'batchAdjustment.findUniqueOrThrow') {
    return { status: 'PENDING', type: reportType, batch: { quantity: 3, holdStatus: null } }
  }
  if (key === 'batchAdjustment.update') return { id: ADJUSTMENT_ID, status: 'APPROVED' }
  if (key === 'inventoryReservation.findMany') return []
  if (key === 'productBatch.findMany') return []
  if (key === 'productBatch.create') return { id: 'lot-renewed' }
  return {}
}

/** A transaction client that records each call instead of running it. */
const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw') {
        return async (arg: unknown) => {
          calls.push(`$queryRaw: ${sqlText(arg)}`)
          return [{ variant_id: VARIANT_ID, branch_id: BRANCH_ID, quantity: 8 }]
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
            return async () => {
              calls.push(`${model}.${method}`)
              return answer(model, method)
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
      // Read outside the transaction (getBatchAdjustmentData): a pending report on a lot of an open branch
      batchAdjustment: {
        findUnique: async () => ({
          id: ADJUSTMENT_ID,
          status: 'PENDING',
          type: reportType,
          batchId: BATCH_ID,
          batch: {
            id: BATCH_ID,
            storeId: STORE_ID,
            productId: 'product-1',
            variantId: outsideVariantId,
            branchId: BRANCH_ID,
            batchCode: 'L1',
            quantity: 3,
            holdStatus: null,
            expiryDate: new Date('2030-01-01'),
            branch: { id: BRANCH_ID, deletedAt: null },
          },
        }),
      },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    },
  }),
)

/** Writes to the lot, the report, stock or the movement history (the lock's own createMany is not one). */
function isWrite(call: string): boolean {
  return (
    /^productBatch\.(update|create|updateMany|upsert)/.test(call) ||
    /^batchAdjustment\.(update|updateMany)/.test(call) ||
    /^inventoryMovement\.create/.test(call) ||
    /^variantInventory\.(update|updateMany|upsert)/.test(call) ||
    /^\$executeRaw: UPDATE variant_inventory/.test(call)
  )
}

const STOCK_ROW_LOCK = /^\$queryRaw: SELECT .* FROM variant_inventory .* FOR UPDATE$/
const BRANCH_LOCK = /^\$queryRaw: SELECT id FROM branches WHERE id IN \(\?\) ORDER BY id FOR KEY SHARE$/
const VARIANT_LOCK = /^\$queryRaw: SELECT id FROM product_variants WHERE id = \? FOR KEY SHARE$/

async function approve(type: string, newQuantity?: number) {
  reportType = type
  const { approveBatchAdjustmentService } = await import(
    '@/features/product-expiry/services/approve-batch-adjustment.service'
  )
  return approveBatchAdjustmentService({
    adjustmentId: ADJUSTMENT_ID,
    approvedById: 'user-1',
    isOwnerOrAdmin: true,
    storeId: STORE_ID,
    newQuantity,
  })
}

/** Branch → where the lot is → variant → stock row, and nothing else before the stock row. */
function expectStockRowLockedFirst() {
  const lockIndex = calls.findIndex((call) => STOCK_ROW_LOCK.test(call))
  expect(lockIndex).toBe(5)
  expect(calls[0]).toMatch(BRANCH_LOCK)
  expect(calls[1]).toBe('productBatch.findUniqueOrThrow')
  // lockBatchStockRowData takes the branch again (already held: it doesn't wait)
  expect(calls[2]).toMatch(BRANCH_LOCK)
  expect(calls[3]).toMatch(VARIANT_LOCK)
  expect(calls[4]).toBe('variantInventory.createMany')
  // The report and the lot are re-read under the lock, never before it
  expect(calls.indexOf('batchAdjustment.findUniqueOrThrow')).toBeGreaterThan(lockIndex)
  for (const [index, call] of calls.entries()) {
    if (isWrite(call)) expect({ call, afterLock: index > lockIndex }).toEqual({ call, afterLock: true })
  }
}

beforeEach(() => {
  calls = []
  outsideVariantId = VARIANT_ID
  lotNow = { variantId: VARIANT_ID, branchId: BRANCH_ID, branch: { deletedAt: null } }
})

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

describe('approving a lot report: the stock row is locked before the lot (same order as a sale)', () => {
  it('total loss: lock, then zero the lot, move stock and close the report', async () => {
    await approve('PERDIDA_TOTAL')

    expectStockRowLockedFirst()
    expect(calls).toContain('productBatch.update')
    expect(calls).toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('batchAdjustment.update')
  })

  it('supplier claim: lock, then put the lot on hold (stock does not move)', async () => {
    await approve('RECLAMO_PROVEEDOR')

    expectStockRowLockedFirst()
    expect(calls).toContain('productBatch.update')
    expect(calls).not.toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('batchAdjustment.update')
  })

  it('renewal: lock, then close the lot and create its replacement', async () => {
    await approve('RENOVADO', 5)

    expectStockRowLockedFirst()
    expect(calls).toContain('productBatch.update')
    expect(calls).toContain('productBatch.create')
    expect(calls).toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('batchAdjustment.update')
  })

  it('entry error: lock, then zero the lot and move stock', async () => {
    await approve('CARGA_ERRONEA')

    expectStockRowLockedFirst()
    expect(calls).toContain('productBatch.update')
    expect(calls).toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('batchAdjustment.update')
  })

  it('quantity correction: lock, then set the lot to the corrected quantity and move stock', async () => {
    await approve('CORRECCION_CANTIDAD', 2)

    expectStockRowLockedFirst()
    expect(calls).toContain('productBatch.update')
    expect(calls).toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('batchAdjustment.update')
  })
})

describe('approving a lot report: the lot is re-checked under the branch lock (1054)', () => {
  it('a lot moved to another branch by a branch close in the meantime: BATCH_MOVED_MEANWHILE, nothing locked or written after', async () => {
    lotNow = { variantId: VARIANT_ID, branchId: 'branch-destination', branch: { deletedAt: null } }
    const error = await rejectionOf(approve('PERDIDA_TOTAL'))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_MOVED_MEANWHILE)
    expect(calls[0]).toMatch(BRANCH_LOCK)
    expect(calls).toEqual([calls[0], 'productBatch.findUniqueOrThrow'])
  })

  it('a lot whose variant changed in the meantime: BATCH_MOVED_MEANWHILE', async () => {
    lotNow = { variantId: null, branchId: BRANCH_ID, branch: { deletedAt: null } }
    const error = await rejectionOf(approve('PERDIDA_TOTAL'))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_MOVED_MEANWHILE)
    expect(calls.some(isWrite)).toBe(false)
  })

  it('its branch closed in the meantime with the lot still there ("discard"): BATCH_BRANCH_ARCHIVED, nothing written', async () => {
    lotNow = { variantId: VARIANT_ID, branchId: BRANCH_ID, branch: { deletedAt: new Date() } }
    const error = await rejectionOf(approve('PERDIDA_TOTAL'))

    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_ARCHIVED)
    expect(calls.some(isWrite)).toBe(false)
    expect(calls.some((call) => STOCK_ROW_LOCK.test(call))).toBe(false)
  })

  it('a lot without a variant: the branch is still locked and re-checked first, no stock row is touched', async () => {
    outsideVariantId = null
    lotNow = { variantId: null, branchId: BRANCH_ID, branch: { deletedAt: null } }
    await approve('PERDIDA_TOTAL')

    expect(calls[0]).toMatch(BRANCH_LOCK)
    expect(calls[1]).toBe('productBatch.findUniqueOrThrow')
    expect(calls.some((call) => STOCK_ROW_LOCK.test(call))).toBe(false)
    expect(calls).not.toContain('inventoryMovement.create')
    expect(calls.at(-1)).toBe('batchAdjustment.update')
  })
})
