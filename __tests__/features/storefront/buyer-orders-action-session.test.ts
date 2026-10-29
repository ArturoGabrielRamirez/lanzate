/**
 * "Mis pedidos" uses the session's buyer (sales-full-audit-2026-10-28.md, A6)
 *
 * getBuyerOrdersAction is called from the browser ("Cargar más"), so it used
 * to list the orders of whatever userId the request carried. Now it requires
 * a session and always uses that user, ignoring any userId in the input.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

let sessionUser: { id: string } | null = null
const dataCalls: unknown[][] = []

mock.module('@/features/auth/utils', () => ({
  requireAuth: async (message: string) => {
    if (!sessionUser) throw new Error(message)
    return { authUser: { id: 'supabase-id' }, dbUser: sessionUser }
  },
}))

mock.module('@/features/storefront/orders/data/get-buyer-orders.data', () => ({
  getBuyerOrdersData: async (...args: unknown[]) => {
    dataCalls.push(args)
    return { orders: [], total: 0 }
  },
}))

import { getBuyerOrdersAction } from '@/features/storefront/orders/actions/get-buyer-orders.action'

beforeEach(() => {
  sessionUser = null
  dataCalls.length = 0
})

describe('getBuyerOrdersAction', () => {
  it('fails without a session and reads nothing', async () => {
    const result = await getBuyerOrdersAction({ storeId: 'store-1', page: 1 })

    expect(result.hasError).toBe(true)
    expect(dataCalls).toHaveLength(0)
  })

  it("uses the session's user, not a userId sent by the browser", async () => {
    sessionUser = { id: 'session-user' }

    const forged = { storeId: 'store-1', page: 2, userId: 'someone-else' } as Parameters<typeof getBuyerOrdersAction>[0]
    const result = await getBuyerOrdersAction(forged)

    expect(result.hasError).toBe(false)
    expect(dataCalls).toEqual([['session-user', 'store-1', 2]])
  })
})
