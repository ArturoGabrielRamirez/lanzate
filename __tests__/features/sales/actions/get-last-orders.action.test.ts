/**
 * getLastOrdersAction Tests (the POS widget; cash registers stage 12, spec §6.1)
 *
 * - The scope is asked for the authenticated user (the screen sends no shift).
 * - Without a shift: the whole store, without a day cut and without a branch
 *   filter (as before), the last POS_LAST_ORDERS_COUNT orders.
 * - With a shift: the shift's sales.
 * - Unauthenticated: an error, no scope and no query.
 * Prisma, auth and the scope lookup are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types'
import { POS_LAST_ORDERS_COUNT } from '@/features/sales/constants/pos'

import type { Prisma } from '@prisma/client'

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }))

let mockAuthUser: { id: string } | null = { id: 'user-1' }
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => {
    if (!mockAuthUser) throw new Error('NOT_AUTHENTICATED')
    return { dbUser: mockAuthUser }
  },
}))
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async () => ({ store: { ownerId: 'owner-1' } }),
}))

let mockScope: PosOrdersScope = { kind: 'store' }
const scopeCalls: Array<[string, string]> = []
mock.module('@/features/cash-registers/data/get-pos-orders-scope.data', () => ({
  getPosOrdersScopeData: async (storeId: string, userId: string) => {
    scopeCalls.push([storeId, userId])
    return mockScope
  },
}))

const queries: Array<{ where: Prisma.OrderWhereInput; take?: number; orderBy?: unknown }> = []
mock.module('@/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: async (args: { where: Prisma.OrderWhereInput; take?: number; orderBy?: unknown }) => {
        queries.push(args)
        return [
          {
            id: 'o-1',
            saleNumber: 7,
            customerName: null,
            total: { toNumber: () => 1200 },
            currency: 'ARS',
            lifecycleStatus: 'COMPLETED',
            paymentStatus: 'PAID',
            channel: 'POS',
            createdAt: new Date('2026-11-14T12:00:00Z'),
            _count: { items: 2 },
          },
        ]
      },
    },
  },
}))

// Loaded after the mocks above
const { getLastOrdersAction } = await import('@/features/sales/actions/get-last-orders.action')

beforeEach(() => {
  mockAuthUser = { id: 'user-1' }
  mockScope = { kind: 'store' }
  scopeCalls.length = 0
  queries.length = 0
})

describe('getLastOrdersAction', () => {
  it('without a shift: the whole store, no day cut, no branch filter, the last few', async () => {
    const result = await getLastOrdersAction('store-1')

    expect(result.hasError).toBeFalsy()
    expect(scopeCalls).toEqual([['store-1', 'user-1']])
    expect(queries[0].where).toEqual({ storeId: 'store-1' })
    expect(queries[0].take).toBe(POS_LAST_ORDERS_COUNT)
    expect(queries[0].orderBy).toEqual({ createdAt: 'desc' })
    expect(result.payload?.[0]).toMatchObject({ id: 'o-1', total: 1200, itemCount: 2, createdAt: '2026-11-14T12:00:00.000Z' })
  })

  it('with a shift: the shift\'s sales', async () => {
    const openedAt = new Date('2026-11-14T11:00:00Z')
    mockScope = { kind: 'shift', shiftId: 'shift-1', cashierUserId: 'user-1', openedAt }

    await getLastOrdersAction('store-1')

    expect(queries[0].where).toEqual({
      storeId: 'store-1',
      OR: [
        { payments: { some: { cashShiftId: 'shift-1' } } },
        { createdByUserId: 'user-1', createdAt: { gte: openedAt } },
      ],
    })
  })

  it('unauthenticated: an error, without asking the scope or querying', async () => {
    mockAuthUser = null

    const result = await getLastOrdersAction('store-1')

    expect(result.hasError).toBe(true)
    expect(scopeCalls).toHaveLength(0)
    expect(queries).toHaveLength(0)
  })
})
