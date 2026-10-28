/**
 * getPosLastOrdersForDrawerAction Tests
 *
 * Verifies auth-gating and today-only filtering logic.
 * Prisma and auth utilities are mocked — no real DB access.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test'

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }))

// --- Auth mocks ---
let mockAuthUser: { id: string; email: string } | null = { id: 'user-1', email: 'test@test.com' }

mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => {
    if (!mockAuthUser) throw new Error('NOT_AUTHENTICATED')
    return { dbUser: mockAuthUser }
  },
}))

mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async () => ({ store: { ownerId: 'owner-1' } }),
}))

// --- Prisma mock ---
const todayStart = new Date()
todayStart.setHours(0, 0, 0, 0)

const YESTERDAY = new Date(todayStart.getTime() - 1000)
const TODAY = new Date(todayStart.getTime() + 3600_000)

const ALL_ORDERS = [
  {
    id: 'order-today-1',
    storeId: 'store-1',
    saleNumber: 42,
    total: { toNumber: () => 1500 },
    currency: 'ARS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'PAID',
    createdAt: TODAY,
    payments: [{ method: 'MERCADOPAGO' }],
  },
  {
    id: 'order-today-2',
    storeId: 'store-1',
    saleNumber: 41,
    total: { toNumber: () => 800 },
    currency: 'ARS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'PENDING',
    createdAt: TODAY,
    payments: [],
  },
  {
    id: 'order-yesterday',
    storeId: 'store-1',
    saleNumber: 40,
    total: { toNumber: () => 500 },
    currency: 'ARS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'PENDING',
    createdAt: YESTERDAY,
    payments: [{ method: 'CASH' }],
  },
  {
    id: 'order-other-store',
    storeId: 'store-2',
    saleNumber: 1,
    total: { toNumber: () => 200 },
    currency: 'ARS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'PENDING',
    createdAt: TODAY,
    payments: [],
  },
]

mock.module('@/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: async ({ where }: { where: { storeId: string; createdAt: { gte: Date } } }) => {
        return ALL_ORDERS.filter(
          (o) => o.storeId === where.storeId && o.createdAt >= where.createdAt.gte,
        )
      },
    },
  },
}))

import { getPosLastOrdersForDrawerAction } from '@/features/sales/actions/get-last-orders-for-drawer.action'

beforeEach(() => {
  mockAuthUser = { id: 'user-1', email: 'test@test.com' }
})

describe('getPosLastOrdersForDrawerAction', () => {
  it('returns only today\'s orders for the given store — excludes yesterday and other stores', async () => {
    const result = await getPosLastOrdersForDrawerAction('store-1')

    expect(result.hasError).toBeFalsy()
    const rows = result.payload ?? []
    expect(rows.length).toBe(2)
    expect(rows.every((r) => r.id !== 'order-yesterday')).toBe(true)
    expect(rows.every((r) => r.id !== 'order-other-store')).toBe(true)
  })

  it('includes the methods of the payments that stand; empty when no payment exists (point 13)', async () => {
    const result = await getPosLastOrdersForDrawerAction('store-1')

    const rows = result.payload ?? []
    const withPayment = rows.find((r) => r.id === 'order-today-1')
    const withoutPayment = rows.find((r) => r.id === 'order-today-2')

    expect(withPayment?.paymentMethods).toEqual(['MERCADOPAGO'])
    expect(withoutPayment?.paymentMethods).toEqual([])
  })

  it('returns hasError when unauthenticated', async () => {
    mockAuthUser = null

    const result = await getPosLastOrdersForDrawerAction('store-1')

    expect(result.hasError).toBe(true)
  })
})
