/**
 * Stock writers outside of lots lock the branch before the stock rows
 * (agent-os/audits/sales-bajo-stock-lock-order.md)
 *
 * Transferring stock between branches and closing a branch lock the branch
 * FOR UPDATE and then the stock rows. These paths used to lock the stock rows
 * first and ask for the branch only when writing the movement (its foreign key
 * takes the branch FOR KEY SHARE): the opposite order, so a transfer at the
 * same instant could deadlock with them.
 * - the deduction of a sale charged later, handed over unpaid, paid through
 *   the Mercado Pago webhook or reopened (deductOrderStockData);
 * - cancelling and refunding (restockOrderInventoryData);
 * - "Ajustar stock" (adjustInventoryData).
 * Now each takes its branches FOR KEY SHARE, sorted by id, before the stock rows.
 * "Ajustar stock" also re-reads its branch under that lock
 * (sales-bajo-sale-branch-locks.md): closed since the service checked it, it
 * rejects with BRANCH_NOT_FOUND before touching the stock.
 *
 * No database: each function gets a fake transaction that records every call
 * (`@/lib/prisma` is mocked for the adjustment, which opens its own).
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'

const VARIANT_ID = 'variant-1'
const BRANCH_ID = 'branch-1'

/** Every call, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = []
/** The values of each call that locks branches. */
let branchLockValues: unknown[][] = []
/** What the movements of the order say it deducted (restock). */
/** The branch of the adjustment, as read under its lock. */
let adjustBranchDeletedAt: Date | null = null
let saleMovements: Array<{ type: string; orderItemId: string; variantId: string; branchId: string; quantityDelta: number }> = []

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg)
  return sql.replace(/\s+/g, ' ').trim()
}

function answer(model: string, method: string): unknown {
  const key = `${model}.${method}`
  if (key === 'orderItem.findMany') {
    return [{ id: 'item-1', variantId: VARIANT_ID, quantity: 2, productNameSnapshot: 'Taza', fulfillment: { branchId: BRANCH_ID } }]
  }
  if (key === 'productVariant.findMany') {
    return [{ id: VARIANT_ID, deletedAt: null, trackInventory: true, product: { trackInventory: true, tracksExpiry: false } }]
  }
  if (key === 'inventoryMovement.findMany') return saleMovements
  if (key === 'branch.findMany') return []
  if (key === 'variantInventory.findUniqueOrThrow') return { quantity: 10 }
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
          if (sql.includes('FROM branches')) branchLockValues.push((arg as { values: unknown[] }).values)
          if (sql.startsWith('SELECT deleted_at FROM branches')) return [{ deleted_at: adjustBranchDeletedAt }]
          if (sql.includes('FROM variant_inventory') && sql.includes('FOR UPDATE')) {
            return [{ variant_id: VARIANT_ID, branch_id: BRANCH_ID, quantity: 10 }]
          }
          if (sql.includes('FROM product_variants')) return [{ id: VARIANT_ID }]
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

mock.module('@/lib/prisma', () => ({
  prisma: { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx) },
}))

const { deductOrderStockData } = await import('@/features/sales/data/deduct-order-stock.data')
const { restockOrderInventoryData } = await import('@/features/sales/data/restock-order-inventory.data')
const { adjustInventoryData } = await import('@/features/products/data/adjust-inventory.data')

const BRANCH_LOCK = /^\$queryRaw: SELECT id FROM branches WHERE id IN \(.*\) ORDER BY id FOR KEY SHARE$/
const OPEN_BRANCH_LOCK = /^\$queryRaw: SELECT deleted_at FROM branches WHERE id = \? FOR KEY SHARE$/
const STOCK_LOCK = /^(\$queryRaw|\$executeRaw): SELECT .* FROM variant_inventory .* FOR UPDATE$/
const VARIANT_LOCK = /^(\$queryRaw|\$executeRaw): SELECT .* FROM product_variants .* FOR KEY SHARE$/

function indexOf(pattern: RegExp | string): number {
  return calls.findIndex((call) => (typeof pattern === 'string' ? call === pattern : pattern.test(call)))
}

beforeEach(() => {
  calls = []
  branchLockValues = []
  saleMovements = []
  adjustBranchDeletedAt = null
})

describe('deductOrderStockData (pay later, unpaid handover, MP webhook, reopen)', () => {
  it('locks the branch of each line before the stock rows, and writes the movements after', async () => {
    await deductOrderStockData({ tx: fakeTx as never, orderId: 'order-1', createdByUserId: 'user-1' })

    const branchLock = indexOf(BRANCH_LOCK)
    const stockLock = indexOf(STOCK_LOCK)
    expect(branchLock).toBeGreaterThanOrEqual(0)
    expect(branchLock).toBeLessThan(stockLock)
    expect(branchLockValues[0]).toEqual([BRANCH_ID])
    expect(indexOf('inventoryMovement.createMany')).toBeGreaterThan(stockLock)
  })
})

describe('restockOrderInventoryData (cancel, refund)', () => {
  it('locks every branch it deducted at and the return branch, sorted, before the variants and the stock rows', async () => {
    saleMovements = [
      { type: 'SALE_DEDUCT', orderItemId: 'item-1', variantId: VARIANT_ID, branchId: 'branch-2', quantityDelta: -2 },
      { type: 'SALE_DEDUCT', orderItemId: 'item-2', variantId: VARIANT_ID, branchId: BRANCH_ID, quantityDelta: -1 },
    ]
    await restockOrderInventoryData({
      tx: fakeTx as never,
      orderId: 'order-1',
      items: [{ orderItemId: 'item-1', variantId: VARIANT_ID, quantity: 2 }],
      createdByUserId: 'user-1',
      returnBranchId: 'branch-0',
    })

    const branchLock = indexOf(BRANCH_LOCK)
    expect(branchLock).toBeGreaterThanOrEqual(0)
    expect(branchLock).toBeLessThan(indexOf(VARIANT_LOCK))
    expect(branchLock).toBeLessThan(indexOf(STOCK_LOCK))
    expect(branchLockValues[0]).toEqual(['branch-0', BRANCH_ID, 'branch-2'])
    expect(indexOf('inventoryMovement.createMany')).toBeGreaterThan(indexOf(STOCK_LOCK))
  })
})

describe('adjustInventoryData ("Ajustar stock")', () => {
  it('locks the branch, then the variant, then the stock row, then writes', async () => {
    await adjustInventoryData({ variantId: VARIANT_ID, branchId: BRANCH_ID, delta: 3, userId: 'user-1', reason: 'STOCK_RECEIVED' })

    expect(calls[0]).toMatch(OPEN_BRANCH_LOCK)
    expect(branchLockValues[0]).toEqual([BRANCH_ID])
    expect(calls[1]).toMatch(VARIANT_LOCK)
    expect(calls[2]).toBe('variantInventory.createMany')
    expect(calls[3]).toMatch(STOCK_LOCK)
    expect(indexOf('inventoryMovement.create')).toBeGreaterThan(3)
  })

  it('a branch closed since the service checked it: BRANCH_NOT_FOUND, nothing locked after it, nothing written', async () => {
    adjustBranchDeletedAt = new Date()
    let error: string | null = null
    try {
      await adjustInventoryData({ variantId: VARIANT_ID, branchId: BRANCH_ID, delta: 3, userId: 'user-1', reason: 'STOCK_RECEIVED' })
    } catch (caught) {
      error = (caught as Error).message
    }

    expect(error).toBe(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatch(OPEN_BRANCH_LOCK)
  })
})
