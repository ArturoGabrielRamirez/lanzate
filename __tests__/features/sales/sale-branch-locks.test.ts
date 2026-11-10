/**
 * A new sale locks the store, then its branches FOR KEY SHARE, sorted, before
 * anything else (agent-os/audits/sales-bajo-sale-branch-locks.md)
 *
 * - The sale used to take its branch FOR SHARE: "Cambiar sucursal principal"
 *   (store FOR UPDATE → branch update) against the order insert (branch held
 *   → store, through its foreign key) could deadlock. Now FOR KEY SHARE: it
 *   still waits for a branch close or a stock transfer (FOR UPDATE), not for
 *   an edit of the branch.
 * - Before the branches, the store row FOR KEY SHARE: closing the store (store
 *   FOR UPDATE → open-orders check → archive the branches) used to collide
 *   with the FOR SHARE too; with KEY SHARE alone, a sale already past its
 *   branch read could slip into a store being closed.
 * - A POS pickup at another branch (M3) used to lock the pickup branch last,
 *   after its stock rows — the opposite of a transfer between the two
 *   branches. Now both branches are locked in the first query, sorted by id,
 *   and the pickup branch is checked only after that.
 *
 * No database: `@/lib/prisma` is mocked with a fake transaction that records
 * every call, and the steps around the locks (context, MP verification, line
 * resolution) are stubbed. Pricing throws a sentinel: everything this file
 * cares about happens before it.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'

const STORE_ID = 'store-1'
const SALE_BRANCH_ID = 'branch-b'
const PICKUP_BRANCH_ID = 'branch-a'
const STOP = 'STOP_AFTER_BRANCH_CHECKS'

/** Every call, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = []
/** The values of each `$queryRaw`, in order. */
let queryValues: unknown[][] = []
/** The branch rows the locking query returns. */
let lockedRows: Array<{ id: string; deletedAt: Date | null; supportsDelivery: boolean; supportsPickup: boolean }> = []
/** What findPickupBranchData finds (the pickup branch open and taking pickups). */
let pickupBranchFound = true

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
          if (sql.includes('FROM "branches"')) {
            return lockedRows.map((row) => ({ ...row, deliveryFlatRate: null, deliveryFreeAbove: null }))
          }
          return [{ id: STORE_ID }]
        }
      }
      if (model === '$executeRaw') {
        return async (arg: unknown) => {
          calls.push(`$executeRaw: ${sqlText(arg)}`)
          return 0
        }
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async () => {
              calls.push(`${model}.${method}`)
              if (model === 'branch' && method === 'findFirst') return pickupBranchFound ? { id: PICKUP_BRANCH_ID } : null
              if (method === 'findMany') return []
              return null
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
mock.module('@/features/sales/data/get-pos-order-context.data', () => ({
  getPosOrderContextData: async () => ({}),
}))
mock.module('@/features/marketplace/services/verify-pos-mp-payments.service', () => ({
  verifyPosMpPaymentsService: async () => ({ warnings: [] }),
}))
mock.module('@/features/sales/data/resolve-order-lines.data', () => ({
  resolveOrderLinesData: async (_tx: unknown, _storeId: string, items: Array<Record<string, unknown>>) => ({
    items: items.map((item) => ({ ...item, isDigital: false })),
    unavailableProducts: [],
  }),
}))
mock.module('@/features/sales/services/price-pos-cart.service', () => ({
  pricePosCartService: async () => {
    calls.push('pricePosCartService')
    throw new Error(STOP)
  },
}))

const { createOrderTransaction } = await import('@/features/sales/services/create-order-transaction.service')

function sell(options: { pickupBranchId?: string; offline?: boolean; channel?: 'POS' | 'STOREFRONT' } = {}) {
  return createOrderTransaction({
    channel: options.channel ?? 'POS',
    actorUserId: 'user-1',
    orderInput: {
      storeId: STORE_ID,
      branchId: SALE_BRANCH_ID,
      checkoutMode: 'PAID',
      fulfillmentType: 'PICKUP',
      pickupBranchId: options.pickupBranchId,
      offlineQueuedAt: options.offline ? new Date().toISOString() : undefined,
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
    } as never,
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

const STORE_LOCK = /^\$queryRaw: SELECT id FROM "stores" WHERE id = \? FOR KEY SHARE$/
const BRANCHES_LOCK = /^\$queryRaw: SELECT .* FROM "branches" WHERE id IN \(.*\) AND store_id = \? ORDER BY id FOR KEY SHARE$/

function indexOf(pattern: RegExp | string): number {
  return calls.findIndex((call) => (typeof pattern === 'string' ? call === pattern : pattern.test(call)))
}

beforeEach(() => {
  calls = []
  queryValues = []
  pickupBranchFound = true
  lockedRows = [
    { id: PICKUP_BRANCH_ID, deletedAt: null, supportsDelivery: true, supportsPickup: true },
    { id: SALE_BRANCH_ID, deletedAt: null, supportsDelivery: true, supportsPickup: true },
  ]
})

describe('createOrderTransaction: store and branch locks', () => {
  it('locks the store, then its branch FOR KEY SHARE (never FOR SHARE), before anything else', async () => {
    lockedRows = lockedRows.filter((row) => row.id === SALE_BRANCH_ID)
    const error = await rejectionOf(sell())

    expect(error).toBe(STOP)
    expect(calls[0]).toBe("$executeRaw: SET LOCAL lock_timeout = '10s'")
    expect(calls[1]).toMatch(STORE_LOCK)
    expect(queryValues[0]).toEqual([STORE_ID])
    expect(calls[2]).toMatch(BRANCHES_LOCK)
    expect(queryValues[1]).toEqual([SALE_BRANCH_ID, STORE_ID])
    expect(calls.some((call) => /FOR SHARE/.test(call))).toBe(false)
  })

  it('the storefront takes the same locks', async () => {
    lockedRows = lockedRows.filter((row) => row.id === SALE_BRANCH_ID)
    const error = await rejectionOf(sell({ channel: 'STOREFRONT' }))

    expect(error).toBe(STOP)
    expect(calls[1]).toMatch(STORE_LOCK)
    expect(calls[2]).toMatch(BRANCHES_LOCK)
    expect(queryValues[1]).toEqual([SALE_BRANCH_ID, STORE_ID])
  })

  it('its branch closed (or of another store): rejected before anything else', async () => {
    lockedRows = [{ id: SALE_BRANCH_ID, deletedAt: new Date(), supportsDelivery: true, supportsPickup: true }]
    expect(await rejectionOf(sell())).toBe(ORDER_ERROR_MESSAGES.NOT_FOUND)

    calls = []
    lockedRows = []
    expect(await rejectionOf(sell())).toBe(ORDER_ERROR_MESSAGES.NOT_FOUND)
    expect(calls).toHaveLength(3)
  })
})

describe('createOrderTransaction: POS pickup at another branch', () => {
  it('locks both branches in one query, sorted by id, and checks the pickup branch only after it', async () => {
    const error = await rejectionOf(sell({ pickupBranchId: PICKUP_BRANCH_ID }))

    expect(error).toBe(STOP)
    const branchesLock = indexOf(BRANCHES_LOCK)
    expect(branchesLock).toBe(2)
    // branch-a sorts before branch-b: the pickup branch goes first here
    expect(queryValues[1]).toEqual([PICKUP_BRANCH_ID, SALE_BRANCH_ID, STORE_ID])
    expect(calls.filter((call) => BRANCHES_LOCK.test(call))).toHaveLength(1)
    expect(indexOf('branch.findFirst')).toBeGreaterThan(branchesLock)
  })

  it('the same pickup branch as the sale: one branch locked', async () => {
    await rejectionOf(sell({ pickupBranchId: SALE_BRANCH_ID }))

    expect(queryValues[1]).toEqual([SALE_BRANCH_ID, STORE_ID])
    expect(calls).not.toContain('branch.findFirst')
  })

  it('a pickup branch closed or not taking pickups, online: PICKUP_BRANCH_INVALID', async () => {
    pickupBranchFound = false
    const error = await rejectionOf(sell({ pickupBranchId: PICKUP_BRANCH_ID }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.PICKUP_BRANCH_INVALID)
    expect(calls).not.toContain('pricePosCartService')
  })

  it('a pickup branch closed meanwhile, offline: the sale goes on (falls back to its own branch)', async () => {
    pickupBranchFound = false
    const error = await rejectionOf(sell({ pickupBranchId: PICKUP_BRANCH_ID, offline: true }))

    expect(error).toBe(STOP)
    expect(calls).toContain('pricePosCartService')
  })
})
