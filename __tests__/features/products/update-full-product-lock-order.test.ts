/**
 * Saving the edit form locks the store's branches before the product when it
 * can touch stock (agent-os/audits/sales-bajo-stock-lock-order.md)
 *
 * A save with variants can write stock rows (initial stock), take them to 0
 * (going unlimited, archiving the variants removed from the form) and write
 * their movements, whose foreign key asks for each branch. Transferring stock
 * and closing a branch lock the branch FOR UPDATE and then the stock rows: with
 * the product, the variants and the stock rows already held, asking for the
 * branch then could deadlock. Now the store's branches go first
 * (FOR KEY SHARE, by id), like every stock writer; a save that can't touch
 * stock doesn't take them.
 *
 * No database: `@/lib/prisma` is mocked and the transaction is a fake that
 * records every call.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const PRODUCT_ID = 'product-1'

let calls: string[] = []

/** A Prisma.sql object, or the strings of a tagged template (tx.$queryRaw written inline). */
function sqlText(arg: unknown): string {
  const text = Array.isArray(arg) ? arg.join('?') : ((arg as { sql?: string } | undefined)?.sql ?? String(arg))
  return text.replace(/\s+/g, ' ').trim()
}

function answer(model: string, method: string): unknown {
  const key = `${model}.${method}`
  if (key === 'product.findUnique') return { storeId: 'store-1', tracksExpiry: false }
  if (key === 'productVariant.findMany') return []
  return { count: 0 }
}

const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw' || model === '$executeRaw') {
        return async (arg: unknown) => {
          calls.push(`${model}: ${sqlText(arg)}`)
          return model === '$queryRaw' ? [{ deleted_at: null }] : 1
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
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    product: { findUnique: async () => ({ id: PRODUCT_ID, variants: [] }) },
  },
}))

const { updateFullProductData } = await import('@/features/products/data/update-full-product.data')

const STORE_BRANCHES_LOCK = /^\$queryRaw: SELECT b\.id FROM branches b WHERE b\.store_id = \(SELECT p\.store_id FROM products p WHERE p\.id = \?\) ORDER BY b\.id FOR KEY SHARE OF b$/
const PRODUCT_LOCK = /^\$queryRaw: SELECT deleted_at FROM products WHERE id = \? FOR NO KEY UPDATE$/

beforeEach(() => {
  calls = []
})

describe('updateFullProductData: branches before the product when the save can touch stock', () => {
  it('with variants: the store\'s branches (FOR KEY SHARE), then the product', async () => {
    await updateFullProductData(PRODUCT_ID, { variants: [], keptVariantIds: [] } as never)

    expect(calls[0]).toMatch(STORE_BRANCHES_LOCK)
    expect(calls[1]).toMatch(PRODUCT_LOCK)
  })

  it('the product sent as unlimited: the branches first too', async () => {
    await updateFullProductData(PRODUCT_ID, { basicInfo: { trackInventory: false } } as never)

    expect(calls[0]).toMatch(STORE_BRANCHES_LOCK)
    expect(calls[1]).toMatch(PRODUCT_LOCK)
  })

  it('a save that can\'t touch stock (only the name): no branch lock, the product first', async () => {
    await updateFullProductData(PRODUCT_ID, { basicInfo: { name: 'Taza grande' } } as never)

    expect(calls[0]).toMatch(PRODUCT_LOCK)
    expect(calls.some((call) => call.includes('FROM branches'))).toBe(false)
  })
})
