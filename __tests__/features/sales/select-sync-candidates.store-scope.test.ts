/**
 * Store scope of the upload (offline stage 7, spec 4.9, decision D1)
 *
 * `selectSyncCandidates` and `selectCashShiftOperationCandidates` with:
 * - `'selected'` (default, inside the POS): only the selected store; the other stores' sales wait (counted);
 * - `'any'` (outside the POS): the store does not matter, the USER still does (what belongs to another user waits).
 */

import { describe, expect, it } from 'bun:test'

import type { PendingCashShiftOperation, PendingOrder } from '@/features/sales/types/offline-queue.types'
import { selectCashShiftOperationCandidates } from '@/features/sales/utils/plan-offline-sync'
import { selectSyncCandidates } from '@/features/sales/utils/select-sync-candidates'

const NOW = new Date('2026-12-08T12:00:00.000Z')

function sale(
  id: string,
  { userId = 'u1', storeId = 's1', status = 'pending' }: { userId?: string; storeId?: string | null; status?: PendingOrder['metadata']['status'] } = {}
): PendingOrder {
  return {
    id,
    userId,
    ...(storeId ? { storeId } : {}),
    orderData: { storeId: storeId ?? 'legacy', branchId: 'b1', items: [] },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status, error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingOrder
}

function shiftOperation(id: string, { userId = 'u1', storeId = 's1' }: { userId?: string; storeId?: string } = {}): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id,
    userId,
    storeId,
    operation: { kind: 'open' },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingCashShiftOperation
}

const ids = (orders: Array<{ id: string }>) => orders.map((order) => order.id)

describe('selectSyncCandidates: storeScope', () => {
  const orders = [sale('mine-s1'), sale('mine-s2', { storeId: 's2' }), sale('other-user-s1', { userId: 'u2' }), sale('other-user-s2', { userId: 'u2', storeId: 's2' })]

  it('"selected" (the default) uploads only the selected store; the other store and the other user wait', () => {
    const byDefault = selectSyncCandidates(orders, { now: NOW, userId: 'u1', storeId: 's1' })
    const explicit = selectSyncCandidates(orders, { now: NOW, userId: 'u1', storeId: 's1', storeScope: 'selected' })

    expect(ids(byDefault.toSync)).toEqual(['mine-s1'])
    expect(byDefault.waitingOtherOwner).toBe(3)
    expect(explicit).toEqual(byDefault)
  })

  it('"any" takes everything of the user from every store; only the other user waits', () => {
    const result = selectSyncCandidates(orders, { now: NOW, userId: 'u1', storeId: null, storeScope: 'any' })

    expect(ids(result.toSync)).toEqual(['mine-s1', 'mine-s2'])
    expect(result.waitingOtherOwner).toBe(2)
  })

  it('"any" ignores the selected store even when one is given', () => {
    const result = selectSyncCandidates(orders, { now: NOW, userId: 'u1', storeId: 's1', storeScope: 'any' })

    expect(ids(result.toSync)).toEqual(['mine-s1', 'mine-s2'])
  })

  it('"selected" with no store selected uploads only sales that carry no store', () => {
    const result = selectSyncCandidates([sale('s1-sale'), sale('legacy', { storeId: null })], { now: NOW, userId: 'u1', storeId: null })

    expect(ids(result.toSync)).toEqual(['legacy'])
    expect(result.waitingOtherOwner).toBe(1)
  })

  it('"any" with a signed-out cashier (userId null) only takes sales with no owner', () => {
    const result = selectSyncCandidates([sale('mine'), sale('legacy-owner', { userId: 'unknown' })], { now: NOW, userId: null, storeId: null, storeScope: 'any' })

    expect(ids(result.toSync)).toEqual(['legacy-owner'])
  })

  it('"any" keeps the due/in-review rules: a sale in review is never picked, nor counted as waiting', () => {
    const result = selectSyncCandidates(
      [sale('review', { status: 'requires_review' }), sale('review-other', { userId: 'u2', status: 'requires_review' })],
      { now: NOW, userId: 'u1', storeId: null, storeScope: 'any' }
    )

    expect(result.toSync).toEqual([])
    expect(result.waitingOtherOwner).toBe(0)
  })
})

describe('selectCashShiftOperationCandidates: storeScope', () => {
  const operations = [shiftOperation('mine-s1'), shiftOperation('mine-s2', { storeId: 's2' }), shiftOperation('other-s1', { userId: 'u2' })]

  it('"selected" (default): only the selected store of the user', () => {
    expect(ids(selectCashShiftOperationCandidates(operations, { now: NOW, userId: 'u1', storeId: 's1' }))).toEqual(['mine-s1'])
    expect(ids(selectCashShiftOperationCandidates(operations, { now: NOW, userId: 'u1', storeId: 's2', storeScope: 'selected' }))).toEqual(['mine-s2'])
  })

  it('"any": every store of the user, never another user\'s operation', () => {
    const picked = selectCashShiftOperationCandidates(operations, { now: NOW, userId: 'u1', storeId: null, storeScope: 'any' })

    expect(ids(picked)).toEqual(['mine-s1', 'mine-s2'])
  })

  it('"any" with no signed-in user takes nothing (a shift operation always has an owner)', () => {
    expect(selectCashShiftOperationCandidates(operations, { now: NOW, userId: null, storeId: null, storeScope: 'any' })).toEqual([])
  })
})
