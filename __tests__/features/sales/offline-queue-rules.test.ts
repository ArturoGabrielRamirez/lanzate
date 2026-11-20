/**
 * Offline Queue Rules Tests (point 8)
 *
 * Pure rules behind the offline sales queue:
 * - classifySyncError: network/server failures are retried forever; only problems
 *   retrying cannot fix (invalid data, no permission, missing product, no stock)
 *   go to review.
 * - selectSyncCandidates: due pending/failed sales of the current user and store;
 *   recovers sales stuck in "syncing"; counts sales waiting for another user/store.
 * - describeOfflineWarnings: one human message (i18n key + values) per warning.
 * - decideCheckoutFailure: a confirm that got no server response is queued; a
 *   server answer (promo ended, insufficient payment…) is shown, never queued.
 */

import { describe, expect, it } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { PendingOrder } from '@/features/sales/types/offline-queue.types'
import { classifySyncError } from '@/features/sales/utils/classify-sync-error'
import { decideCheckoutFailure } from '@/features/sales/utils/decide-checkout-failure'
import { describeOfflineWarnings } from '@/features/sales/utils/describe-offline-warnings'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { selectSyncCandidates } from '@/features/sales/utils/select-sync-candidates'
import { syncErrorMessageKey } from '@/features/sales/utils/sync-error-message-key'

const NOW = new Date('2026-10-26T12:00:00Z')

function pending(overrides: Omit<Partial<PendingOrder>, 'metadata'> & { metadata?: Partial<PendingOrder['metadata']> } = {}): PendingOrder {
  const { metadata, ...rest } = overrides
  return {
    id: 'o1',
    userId: 'user-1',
    storeId: 'store-1',
    orderData: { storeId: 'store-1', branchId: 'b1', items: [] },
    ...rest,
    metadata: {
      timestamp: '2026-10-26T11:00:00Z',
      retryCount: 0,
      status: 'pending',
      error: null,
      lastAttemptAt: null,
      nextRetryAt: null,
      ...metadata,
    },
  }
}

describe('classifySyncError', () => {
  it('retries when the server did not answer (network, 5xx)', () => {
    expect(classifySyncError({ kind: 'no-response' })).toBe('retry')
  })

  it('retries an expired session (waits for login)', () => {
    expect(classifySyncError({ kind: 'response', message: ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED })).toBe('retry')
  })

  it('sends insufficient stock to review', () => {
    expect(classifySyncError({ kind: 'response', message: 'Insufficient stock for variant v1 at branch b1. Available: 0, Requested: 1' })).toBe('review')
  })

  it('sends missing products, stores without access and invalid data to review', () => {
    expect(classifySyncError({ kind: 'response', message: ORDER_ERROR_MESSAGES.NOT_FOUND })).toBe('review')
    expect(classifySyncError({ kind: 'response', message: 'errors.store.notFound' })).toBe('review')
    expect(classifySyncError({ kind: 'response', message: 'errors.order.itemsMin' })).toBe('review')
  })

  it('retries unknown or unexpected errors', () => {
    expect(classifySyncError({ kind: 'response', message: 'global.errors.unexpected' })).toBe('retry')
    expect(classifySyncError({ kind: 'response', message: undefined })).toBe('retry')
  })
})

describe('selectSyncCandidates', () => {
  const owner = { userId: 'user-1', storeId: 'store-1' }

  it('picks pending sales and failed sales whose retry is due', () => {
    const result = selectSyncCandidates(
      [
        pending({ id: 'p' }),
        pending({ id: 'due', metadata: { status: 'failed', nextRetryAt: '2026-10-26T11:59:00Z' } }),
        pending({ id: 'later', metadata: { status: 'failed', nextRetryAt: '2026-10-26T12:05:00Z' } }),
        pending({ id: 'review', metadata: { status: 'requires_review' } }),
      ],
      { now: NOW, ...owner },
    )
    expect(result.toSync.map((o) => o.id)).toEqual(['p', 'due'])
  })

  it('recovers sales stuck in syncing for more than 2 minutes', () => {
    const result = selectSyncCandidates(
      [
        pending({ id: 'stuck', metadata: { status: 'syncing', lastAttemptAt: '2026-10-26T11:50:00Z' } }),
        pending({ id: 'in-flight', metadata: { status: 'syncing', lastAttemptAt: '2026-10-26T11:59:30Z' } }),
      ],
      { now: NOW, ...owner },
    )
    expect(result.toSync.map((o) => o.id)).toEqual(['stuck'])
  })

  it('only syncs sales of the current user and store, and counts the rest', () => {
    const result = selectSyncCandidates(
      [
        pending({ id: 'mine' }),
        pending({ id: 'other-user', userId: 'user-2' }),
        pending({ id: 'other-store', storeId: 'store-2' }),
      ],
      { now: NOW, ...owner },
    )
    expect(result.toSync.map((o) => o.id)).toEqual(['mine'])
    expect(result.waitingOtherOwner).toBe(2)
  })

  it('treats legacy sales without owner as belonging to the current user and store', () => {
    const legacy = pending({ id: 'legacy', userId: 'unknown', storeId: undefined })
    expect(selectSyncCandidates([legacy], { now: NOW, ...owner }).toSync.map((o) => o.id)).toEqual(['legacy'])
  })
})

describe('describeOfflineWarnings', () => {
  it('returns one message per warning', () => {
    expect(
      describeOfflineWarnings([
        { code: 'PRICE_DIFFERENCE', productName: 'Remera', expected: 1000, charged: 1100 },
        { code: 'PAYMENT_SHORT', missing: 100 },
      ]),
    ).toEqual([
      { key: 'priceDifference', values: { product: 'Remera', expected: 1000, charged: 1100 } },
      { key: 'paymentShort', values: { missing: 100 } },
    ])
  })

  it('covers every warning code', () => {
    const keys = describeOfflineWarnings([
      { code: 'PAYMENT_OVER_NON_CASH', excess: 200 },
      { code: 'TOTAL_DIFFERENCE', expected: 900, charged: 1000 },
      { code: 'BELOW_MINIMUM', minimum: 5000 },
      { code: 'METHOD_NOT_ENABLED', method: 'CARD' },
      { code: 'QUEUED_TOO_OLD', queuedAt: '2026-10-20T10:00:00Z' },
    ]).map((m) => m.key)
    expect(keys).toEqual(['paymentOverNonCash', 'totalDifference', 'belowMinimum', 'methodNotEnabled', 'queuedTooOld'])
  })
})

describe('decideCheckoutFailure', () => {
  it('queues the sale when the server gave no response', () => {
    expect(decideCheckoutFailure({ kind: 'no-response' })).toBe('enqueue')
  })

  it('shows the error when the server answered', () => {
    expect(decideCheckoutFailure({ kind: 'response', message: ORDER_ERROR_MESSAGES.PROMO_ENDED })).toBe('show-error')
  })
})

describe('syncErrorMessageKey', () => {
  it('maps raw server errors to plain-language keys', () => {
    expect(syncErrorMessageKey('Insufficient stock for variant v1 at branch b1. Available: 0, Requested: 1')).toBe('insufficientStock')
    // Point 11: the stock check speaks i18n (product, available, reserved) — still a stock problem
    expect(syncErrorMessageKey(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)).toBe('insufficientStock')
    expect(classifySyncError({ kind: 'response', message: ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK })).toBe('review')
    expect(syncErrorMessageKey('errors.order.notFound')).toBe('notAvailable')
    expect(syncErrorMessageKey('errors.store.notFound')).toBe('storeUnavailable')
    // A cashier who lost the permission to sell is told so, and the sale waits for review
    expect(syncErrorMessageKey('errors.store.noPermission')).toBe('noPermission')
    expect(classifySyncError({ kind: 'response', message: 'errors.store.noPermission' })).toBe('review')
    expect(syncErrorMessageKey('errors.order.itemsMin')).toBe('invalidData')
    expect(syncErrorMessageKey('boom')).toBe('unknown')
    expect(syncErrorMessageKey(null)).toBeNull()
  })
})

describe('getOfflineSaleInfo', () => {
  it('reads the offline info saved in the CREATED event', () => {
    const info = getOfflineSaleInfo([
      {
        type: 'CREATED',
        createdAt: '2026-10-26T09:02:00Z',
        metadata: {
          channel: 'POS',
          offline: {
            queuedAt: '2026-10-25T23:58:00Z',
            evaluatedAt: '2026-10-25T23:58:00Z',
            warnings: [{ code: 'PAYMENT_SHORT', missing: 100 }],
          },
        },
      },
    ])
    expect(info).toEqual({
      queuedAt: '2026-10-25T23:58:00Z',
      syncedAt: '2026-10-26T09:02:00.000Z',
      warnings: [{ code: 'PAYMENT_SHORT', missing: 100 }],
    })
  })

  it('is null for a normal sale', () => {
    expect(getOfflineSaleInfo([{ type: 'CREATED', createdAt: '2026-10-26T09:02:00Z', metadata: { channel: 'POS' } }])).toBeNull()
  })
})
