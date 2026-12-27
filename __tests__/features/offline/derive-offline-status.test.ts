/**
 * deriveOfflineStatus (offline stage 7, spec 6.1 / 7.2)
 *
 * The state of the global indicator. Priority, highest first: needsLogin > rejected > pending > synced > offline >
 * idle. A pending or rejected item always wins over "synced" and over "no connection". The counts: pending (waiting
 * to go up, syncing or retrying), rejected (`requires_review`), synced in the last `SYNCED_INDICATOR_MS`, and the
 * items of another user.
 */

import { describe, expect, it } from 'bun:test'

import { SYNCED_INDICATOR_MS } from '@/features/offline/constants/offline.constants'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import { deriveOfflineStatus } from '@/features/offline/utils/derive-offline-status'
import type { DeriveOfflineStatusInput } from '@/features/offline/utils/derive-offline-status'
import type { PendingCashShiftOperation, PendingOrder, SyncStatus } from '@/features/sales/types/offline-queue.types'

const NOW = new Date('2026-12-08T12:00:00.000Z')

function order(id: string, status: SyncStatus = 'pending'): PendingOrder {
  return {
    id,
    userId: 'u1',
    storeId: 's1',
    orderData: { storeId: 's1', branchId: 'b1', items: [] },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status, error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingOrder
}

function operation(id: string, status: SyncStatus = 'pending'): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id,
    userId: 'u1',
    storeId: 's1',
    operation: { kind: 'open' },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status, error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingCashShiftOperation
}

function synced(id: string, agoMs: number): OfflineRecentSyncedItem {
  return {
    id,
    kind: 'sale',
    storeId: 's1',
    total: 100,
    saleNumber: 1,
    orderId: `o-${id}`,
    operationKind: null,
    syncedAt: new Date(NOW.getTime() - agoMs).toISOString(),
  }
}

function derive(overrides: Partial<DeriveOfflineStatusInput> = {}) {
  return deriveOfflineStatus({
    connectivity: 'online',
    orders: [],
    cashShiftOperations: [],
    waitingOtherOwner: 0,
    needsLogin: false,
    recentSynced: [],
    now: NOW,
    ...overrides,
  })
}

describe('deriveOfflineStatus: the resting and connection states', () => {
  it('online with nothing in the queue: idle, all counts zero, not disconnected', () => {
    expect(derive()).toEqual({
      state: 'idle',
      pendingCount: 0,
      rejectedCount: 0,
      syncedCount: 0,
      otherOwnerCount: 0,
      isDisconnected: false,
    })
  })

  it('offline without a queue: offline', () => {
    const status = derive({ connectivity: 'offline' })

    expect(status.state).toBe('offline')
    expect(status.isDisconnected).toBe(true)
  })

  it('unreachable without a queue: offline too (and disconnected)', () => {
    const status = derive({ connectivity: 'unreachable' })

    expect(status.state).toBe('offline')
    expect(status.isDisconnected).toBe(true)
  })
})

describe('deriveOfflineStatus: priority between states', () => {
  it('pending wins over offline (the person must see something is left)', () => {
    const status = derive({ connectivity: 'offline', orders: [order('a')] })

    expect(status.state).toBe('pending')
    expect(status.isDisconnected).toBe(true)
  })

  it('pending wins over synced', () => {
    expect(derive({ orders: [order('a')], recentSynced: [synced('x', 1000)] }).state).toBe('pending')
  })

  it('synced wins over offline', () => {
    expect(derive({ connectivity: 'offline', recentSynced: [synced('x', 1000)] }).state).toBe('synced')
  })

  it('rejected wins over pending', () => {
    const status = derive({ orders: [order('a'), order('b', 'requires_review')] })

    expect(status.state).toBe('rejected')
    expect(status.pendingCount).toBe(1)
    expect(status.rejectedCount).toBe(1)
  })

  it('rejected wins over synced and over offline', () => {
    expect(derive({ orders: [order('b', 'requires_review')], recentSynced: [synced('x', 1000)] }).state).toBe('rejected')
    expect(derive({ connectivity: 'offline', orders: [order('b', 'requires_review')] }).state).toBe('rejected')
  })

  it('needsLogin wins over everything', () => {
    expect(derive({ needsLogin: true }).state).toBe('needsLogin')
    expect(
      derive({
        needsLogin: true,
        connectivity: 'offline',
        orders: [order('a'), order('b', 'requires_review')],
        recentSynced: [synced('x', 1000)],
      }).state
    ).toBe('needsLogin')
  })
})

describe('deriveOfflineStatus: the counts', () => {
  it('sales and shift operations are counted together', () => {
    const status = derive({
      orders: [order('a'), order('b', 'failed'), order('c', 'syncing')],
      cashShiftOperations: [operation('o1'), operation('o2', 'requires_review')],
    })

    expect(status.pendingCount).toBe(4)
    expect(status.rejectedCount).toBe(1)
  })

  it('failed (retrying) and syncing count as pending, never as rejected', () => {
    const status = derive({ orders: [order('a', 'failed'), order('b', 'syncing')] })

    expect(status.pendingCount).toBe(2)
    expect(status.rejectedCount).toBe(0)
    expect(status.state).toBe('pending')
  })

  it('only a shift operation in review: rejected', () => {
    const status = derive({ cashShiftOperations: [operation('o', 'requires_review')] })

    expect(status.state).toBe('rejected')
    expect(status.rejectedCount).toBe(1)
    expect(status.pendingCount).toBe(0)
  })

  it('synced counts only what went up in the last SYNCED_INDICATOR_MS', () => {
    const status = derive({
      recentSynced: [synced('new', 1000), synced('edge', SYNCED_INDICATOR_MS - 1), synced('old', SYNCED_INDICATOR_MS), synced('older', 60 * 60 * 1000)],
    })

    expect(status.syncedCount).toBe(2)
    expect(status.state).toBe('synced')
  })

  it('only old synced items: back to the resting state', () => {
    const status = derive({ recentSynced: [synced('old', SYNCED_INDICATOR_MS + 1)] })

    expect(status.state).toBe('idle')
    expect(status.syncedCount).toBe(0)
  })

  it('"of another user" is reported as a number and does not change the state by itself', () => {
    const status = derive({ waitingOtherOwner: 3 })

    expect(status.otherOwnerCount).toBe(3)
    expect(status.state).toBe('idle')
  })
})
