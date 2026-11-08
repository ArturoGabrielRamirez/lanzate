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
 * records every call: the only call before the `SELECT … FROM
 * variant_inventory … FOR UPDATE` is the `createMany` that makes sure the row
 * exists, and every read or write of the lot, the report, stock or its
 * movements comes after it. With the order from before A10 it fails.
 *
 * No database: `@/features/core` is mocked (mockBarrelExports), so nothing
 * here reaches the database in `.env`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'

const VARIANT_ID = 'variant-1'
const BRANCH_ID = 'branch-1'
const BATCH_ID = 'lot-1'
const STORE_ID = 'store-1'
const ADJUSTMENT_ID = 'report-1'

/** Every call the approval makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = []
let reportType = 'PERDIDA_TOTAL'

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg)
  return sql.replace(/\s+/g, ' ').trim()
}

/** Minimal answers for the calls the approval makes inside its transaction. */
function answer(model: string, method: string): unknown {
  const key = `${model}.${method}`
  if (key === 'variantInventory.createMany') return { count: 0 }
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
            variantId: VARIANT_ID,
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

/** The stock row lock is the first lock; before it there is only the createMany that makes the row exist. */
function expectStockRowLockedFirst() {
  const lockIndex = calls.findIndex((call) => STOCK_ROW_LOCK.test(call))
  expect(lockIndex).toBeGreaterThanOrEqual(0)
  expect(calls.slice(0, lockIndex)).toEqual(['variantInventory.createMany'])
  // The report and the lot are re-read under the lock, never before it
  expect(calls.indexOf('batchAdjustment.findUniqueOrThrow')).toBeGreaterThan(lockIndex)
  for (const [index, call] of calls.entries()) {
    if (isWrite(call)) expect({ call, afterLock: index > lockIndex }).toEqual({ call, afterLock: true })
  }
}

beforeEach(() => {
  calls = []
})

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
