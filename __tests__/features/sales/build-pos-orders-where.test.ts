/**
 * buildPosOrdersWhere + startOfArgentineToday (cash registers stage 12, spec
 * §6.1, S1, R-11)
 *
 * - "store" scope: every order of the store (no branch filter), cut at `since`
 *   when given (the drawer) and without a cut otherwise (the widget).
 * - "shift" scope: orders with a payment of the shift OR created by its
 *   cashier since the opening; `since` never applies (the shift is the window).
 * - startOfArgentineToday: Argentina's midnight of the Argentine calendar day,
 *   as a UTC instant (03:00 UTC), at 22:00 and 02:00 Argentine time — the two
 *   hours where the old UTC midnight answered the wrong day.
 */

import { describe, expect, it } from 'bun:test'

import type { PosOrdersScope } from '@/features/cash-registers/types/cash-registers.types'
import { buildPosOrdersWhere, startOfArgentineToday } from '@/features/sales/utils/build-pos-orders-where'

const STORE: PosOrdersScope = { kind: 'store' }
const OPENED_AT = new Date('2026-11-13T23:00:00Z')
const SHIFT: PosOrdersScope = { kind: 'shift', shiftId: 'shift-1', cashierUserId: 'cashier-1', openedAt: OPENED_AT }

describe('buildPosOrdersWhere', () => {
  it('"store" without since: only the store (the widget, as before)', () => {
    expect(buildPosOrdersWhere('store-1', STORE, null)).toEqual({ storeId: 'store-1' })
  })

  it('"store" with since: createdAt.gte, and no branch filter', () => {
    const since = new Date('2026-11-14T03:00:00Z')
    const where = buildPosOrdersWhere('store-1', STORE, since)

    expect(where).toEqual({ storeId: 'store-1', createdAt: { gte: since } })
    expect('branchId' in where).toBe(false)
  })

  it('"shift": payment of the shift OR created by the cashier since the opening', () => {
    expect(buildPosOrdersWhere('store-1', SHIFT, null)).toEqual({
      storeId: 'store-1',
      OR: [
        { payments: { some: { cashShiftId: 'shift-1' } } },
        { createdByUserId: 'cashier-1', createdAt: { gte: OPENED_AT } },
      ],
    })
  })

  it('"shift" ignores since even when given (a shift opened yesterday still shows its sales)', () => {
    const since = new Date('2026-11-14T03:00:00Z')
    const where = buildPosOrdersWhere('store-1', SHIFT, since)

    expect(where).toEqual(buildPosOrdersWhere('store-1', SHIFT, null))
    expect('createdAt' in where).toBe(false)
  })

  it('always scopes by store, in both kinds', () => {
    expect(buildPosOrdersWhere('store-9', STORE, null).storeId).toBe('store-9')
    expect(buildPosOrdersWhere('store-9', SHIFT, null).storeId).toBe('store-9')
  })
})

describe('startOfArgentineToday', () => {
  it('at 22:00 Argentine time (01:00 UTC of the next day) answers that Argentine day\'s midnight', () => {
    // 2026-11-14 22:00 ART = 2026-11-15 01:00 UTC
    const now = new Date('2026-11-15T01:00:00Z')
    expect(startOfArgentineToday(now).toISOString()).toBe('2026-11-14T03:00:00.000Z')
  })

  it('at 02:00 Argentine time (05:00 UTC) answers that same Argentine day\'s midnight', () => {
    // 2026-11-14 02:00 ART = 2026-11-14 05:00 UTC
    const now = new Date('2026-11-14T05:00:00Z')
    expect(startOfArgentineToday(now).toISOString()).toBe('2026-11-14T03:00:00.000Z')
  })

  it('at 23:59 and 00:00 Argentine time the day changes exactly at 03:00 UTC', () => {
    expect(startOfArgentineToday(new Date('2026-11-15T02:59:59Z')).toISOString()).toBe('2026-11-14T03:00:00.000Z')
    expect(startOfArgentineToday(new Date('2026-11-15T03:00:00Z')).toISOString()).toBe('2026-11-15T03:00:00.000Z')
  })

  it('without an argument uses the current instant and never lands in the future', () => {
    const before = Date.now()
    const start = startOfArgentineToday().getTime()

    expect(start).toBeLessThanOrEqual(before)
    expect(before - start).toBeLessThan(24 * 3600_000)
  })
})
