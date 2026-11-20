/**
 * getPosLastOrdersForDrawerAction Tests
 *
 * Verifies auth-gating, the scope the server decides (cash registers stage 12,
 * spec §6.1, S1) and the "today" cut counted from Argentina's midnight (R-11).
 * Prisma, auth and the scope lookup are mocked — no real DB access.
 *
 * The fixtures are built around `startOfArgentineToday()`, never around the
 * process clock's midnight: bun runs in UTC, and a "today" built with
 * `setHours(0, 0, 0, 0)` failed from 21:00 to 24:00 Argentine time
 * (HALLAZGOS.md, stage 12). These tests pass at any hour.
 */

import { describe, it, expect, mock, beforeEach, afterEach, setSystemTime } from 'bun:test'

import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types'
import { startOfArgentineToday } from '@/features/sales/utils/build-pos-orders-where'

import type { Prisma } from '@prisma/client'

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

// --- Scope mock: the server's decision (store or the viewer's open shift) ---
let mockScope: PosOrdersScope = { kind: 'store' }
const scopeCalls: Array<{ storeId: string; userId: string }> = []
mock.module('@/features/cash-registers/data/get-pos-orders-scope.data', () => ({
  getPosOrdersScopeData: async (storeId: string, userId: string) => {
    scopeCalls.push({ storeId, userId })
    return mockScope
  },
}))

// --- Prisma mock ---
const todayStart = startOfArgentineToday()

// 23:30 of the day before, Argentine time: outside "today" even though, in
// UTC, it is already 02:30 of today
const YESTERDAY_2330 = new Date(todayStart.getTime() - 30 * 60_000)
const JUST_BEFORE_MIDNIGHT = new Date(todayStart.getTime() - 1000)
const TODAY = new Date(todayStart.getTime() + 60_000)

interface FakeOrder {
  id: string
  storeId: string
  saleNumber: number
  total: { toNumber: () => number }
  currency: string
  lifecycleStatus: string
  paymentStatus: string
  createdAt: Date
  payments: Array<{ method: string; customKey?: string | null; methodLabel?: string | null }>
}

const ALL_ORDERS: FakeOrder[] = [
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
    createdAt: JUST_BEFORE_MIDNIGHT,
    payments: [{ method: 'CASH' }],
  },
  {
    id: 'order-yesterday-2330',
    storeId: 'store-1',
    saleNumber: 39,
    total: { toNumber: () => 300 },
    currency: 'ARS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'PAID',
    createdAt: YESTERDAY_2330,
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

const findManyWheres: Prisma.OrderWhereInput[] = []

mock.module('@/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: async ({ where }: { where: Prisma.OrderWhereInput }) => {
        findManyWheres.push(where)
        const gte = (where.createdAt as { gte?: Date } | undefined)?.gte
        return ALL_ORDERS.filter((o) => o.storeId === where.storeId && (!gte || o.createdAt >= gte))
      },
    },
  },
}))

// Loaded after the mocks above
const { getPosLastOrdersForDrawerAction } = await import('@/features/sales/actions/get-last-orders-for-drawer.action')

beforeEach(() => {
  mockAuthUser = { id: 'user-1', email: 'test@test.com' }
  mockScope = { kind: 'store' }
  scopeCalls.length = 0
  findManyWheres.length = 0
})

afterEach(() => {
  setSystemTime()
})

describe('getPosLastOrdersForDrawerAction', () => {
  it('returns only today\'s orders for the given store — excludes yesterday and other stores', async () => {
    const result = await getPosLastOrdersForDrawerAction('store-1')

    expect(result.hasError).toBeFalsy()
    const rows = result.payload ?? []
    expect(rows.map((r) => r.id).sort()).toEqual(['order-today-1', 'order-today-2'])
    expect(rows.every((r) => r.id !== 'order-yesterday')).toBe(true)
    expect(rows.every((r) => r.id !== 'order-other-store')).toBe(true)
  })

  it('counts "today" from Argentina\'s midnight: an order of 23:30 of the day before (Argentine time) does not appear', async () => {
    const result = await getPosLastOrdersForDrawerAction('store-1')

    const rows = result.payload ?? []
    expect(rows.some((r) => r.id === 'order-yesterday-2330')).toBe(false)
    // The cut sent to the database is exactly Argentina's midnight (03:00 UTC)
    expect((findManyWheres[0].createdAt as { gte: Date }).gte.getTime()).toBe(todayStart.getTime())
    expect(todayStart.getUTCHours()).toBe(3)
    expect(todayStart.getUTCMinutes()).toBe(0)
  })

  it('without a shift the where has no branch filter: the whole store', async () => {
    await getPosLastOrdersForDrawerAction('store-1')

    expect(findManyWheres[0]).toEqual({ storeId: 'store-1', createdAt: { gte: todayStart } })
    expect('branchId' in findManyWheres[0]).toBe(false)
  })

  it('asks the scope for the authenticated user — the screen sends no shift id', async () => {
    await getPosLastOrdersForDrawerAction('store-1')

    expect(scopeCalls).toEqual([{ storeId: 'store-1', userId: 'user-1' }])
  })

  it('with an open shift, queries the shift\'s sales (payment of the shift, or created by the cashier since the opening), without the day cut', async () => {
    const openedAt = new Date(todayStart.getTime() - 3 * 3600_000) // opened yesterday, Argentine time
    mockScope = { kind: 'shift', shiftId: 'shift-1', cashierUserId: 'user-1', openedAt }

    const result = await getPosLastOrdersForDrawerAction('store-1')

    expect(result.hasError).toBeFalsy()
    expect(findManyWheres[0]).toEqual({
      storeId: 'store-1',
      OR: [
        { payments: { some: { cashShiftId: 'shift-1' } } },
        { createdByUserId: 'user-1', createdAt: { gte: openedAt } },
      ],
    })
  })

  it('includes the methods of the payments that stand; empty when no payment exists (point 13)', async () => {
    const result = await getPosLastOrdersForDrawerAction('store-1')

    const rows = result.payload ?? []
    const withPayment = rows.find((r) => r.id === 'order-today-1')
    const withoutPayment = rows.find((r) => r.id === 'order-today-2')

    expect(withPayment?.paymentMethods).toEqual(['MERCADOPAGO'])
    expect(withoutPayment?.paymentMethods).toEqual([])
  })

  it('at 22:30 Argentine time (01:30 UTC of the next day) still lists the whole Argentine day', async () => {
    // 2026-11-14 22:30 ART. The old UTC midnight would already be 2026-11-15 00:00 UTC
    // (21:00 ART) and would hide the morning sale
    setSystemTime(new Date('2026-11-15T01:30:00Z'))
    const extra: FakeOrder[] = [
      { ...ALL_ORDERS[0], id: 'night-store-morning', storeId: 'store-3', createdAt: new Date('2026-11-14T12:00:00Z') }, // 09:00 ART
      { ...ALL_ORDERS[0], id: 'night-store-2200', storeId: 'store-3', createdAt: new Date('2026-11-15T01:00:00Z') }, // 22:00 ART
      { ...ALL_ORDERS[0], id: 'night-store-yesterday-2330', storeId: 'store-3', createdAt: new Date('2026-11-14T02:30:00Z') }, // 23:30 ART of the 13th
    ]
    ALL_ORDERS.push(...extra)
    try {
      const result = await getPosLastOrdersForDrawerAction('store-3')
      expect((result.payload ?? []).map((r) => r.id).sort()).toEqual(['night-store-2200', 'night-store-morning'])
    } finally {
      ALL_ORDERS.splice(ALL_ORDERS.length - extra.length, extra.length)
    }
  })

  it('at 02:00 Argentine time (05:00 UTC) the sales of 23:30 of the day before are already out', async () => {
    setSystemTime(new Date('2026-11-14T05:00:00Z'))
    const extra: FakeOrder[] = [
      { ...ALL_ORDERS[0], id: 'early-store-0130', storeId: 'store-4', createdAt: new Date('2026-11-14T04:30:00Z') }, // 01:30 ART
      { ...ALL_ORDERS[0], id: 'early-store-yesterday-2330', storeId: 'store-4', createdAt: new Date('2026-11-14T02:30:00Z') }, // 23:30 ART of the 13th
    ]
    ALL_ORDERS.push(...extra)
    try {
      const result = await getPosLastOrdersForDrawerAction('store-4')
      expect((result.payload ?? []).map((r) => r.id)).toEqual(['early-store-0130'])
    } finally {
      ALL_ORDERS.splice(ALL_ORDERS.length - extra.length, extra.length)
    }
  })

  it('returns hasError when unauthenticated, without asking for the scope', async () => {
    mockAuthUser = null

    const result = await getPosLastOrdersForDrawerAction('store-1')

    expect(result.hasError).toBe(true)
    expect(scopeCalls).toHaveLength(0)
  })
})
