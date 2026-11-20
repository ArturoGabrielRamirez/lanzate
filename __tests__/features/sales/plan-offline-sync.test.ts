/**
 * Plan Offline Sync Tests (cash registers stage 19, spec §4.16)
 *
 * Pure rules that put the shift operations made without connection (open,
 * close, movement) in the same sync round as the queued sales:
 * - selectCashShiftOperationCandidates: only the current cashier and store,
 *   and only the due ones (same rule as the sales: pending, failed with its
 *   retry due, stuck in "syncing").
 * - planOfflineSync: without shift operations, the sales exactly as they came
 *   (the queue of a POS without cash registers does not change); with them,
 *   everything by device time, stable on ties.
 * - isWaitingOnCashShift: the opening before the sales, movements and close
 *   of its shift (also while it is in review); the close after the sales and
 *   movements of its shift made before it; an opening after an earlier close
 *   of the same cashier that is not in review.
 * - withRecordedCashShiftId: a recorded opening gives its server id to the
 *   items of its shift.
 * - cashShiftKeyOfItem and classifyCashShiftSyncError.
 */

import { describe, expect, it } from 'bun:test'

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import type { OfflineCashShiftOperation } from '@/features/cash-registers/types/cash-registers.types'
import type {
  OfflineSyncItem,
  PendingCashShiftOperation,
  PendingOrder,
  QueuedOrderMetadata,
} from '@/features/sales/types/offline-queue.types'
import { classifyCashShiftSyncError } from '@/features/sales/utils/classify-cash-shift-sync-error'
import {
  cashShiftKeyOfItem,
  isWaitingOnCashShift,
  planOfflineSync,
  selectCashShiftOperationCandidates,
  withRecordedCashShiftId,
} from '@/features/sales/utils/plan-offline-sync'
import { selectSyncCandidates } from '@/features/sales/utils/select-sync-candidates'

const NOW = new Date('2026-11-15T12:00:00Z')
const REF = '11111111-1111-4111-8111-111111111111'
const OTHER_REF = '22222222-2222-4222-8222-222222222222'

function metadata(timestamp: string, overrides: Partial<QueuedOrderMetadata> = {}): QueuedOrderMetadata {
  return { timestamp, retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null, ...overrides }
}

function sale(
  id: string,
  timestamp: string,
  shift: { cashShiftId?: string | null; cashShiftClientReferenceId?: string | null } = {},
  overrides: Partial<PendingOrder> & { meta?: Partial<QueuedOrderMetadata> } = {},
): PendingOrder {
  const { meta, ...rest } = overrides
  return {
    id,
    userId: 'user-1',
    storeId: 'store-1',
    orderData: { storeId: 'store-1', branchId: 'b1', items: [], ...shift } as PendingOrder['orderData'],
    metadata: metadata(timestamp, meta),
    ...rest,
  }
}

function openOp(clientReferenceId: string, occurredAt: string): OfflineCashShiftOperation {
  return {
    kind: 'open',
    storeId: 'store-1',
    branchId: 'b1',
    registerId: 'r1',
    registerName: 'Caja 1',
    branchName: 'Centro',
    countedCash: 0,
    clientReferenceId,
    occurredAt,
  }
}

function closeOp(shift: { shiftId?: string | null; clientReferenceId?: string | null }, occurredAt: string): OfflineCashShiftOperation {
  return {
    kind: 'close',
    storeId: 'store-1',
    shift: { shiftId: shift.shiftId ?? null, clientReferenceId: shift.clientReferenceId ?? null },
    countedCash: 100,
    withdrawal: 0,
    occurredAt,
  }
}

function movementOp(shift: { shiftId?: string | null; clientReferenceId?: string | null }, occurredAt: string): OfflineCashShiftOperation {
  return {
    kind: 'movement',
    storeId: 'store-1',
    shift: { shiftId: shift.shiftId ?? null, clientReferenceId: shift.clientReferenceId ?? null },
    type: 'INCOME',
    category: 'OTHER_INCOME',
    amount: 50,
    reason: 'Cambio',
    occurredAt,
  }
}

function op(
  id: string,
  operation: OfflineCashShiftOperation,
  overrides: Partial<Omit<PendingCashShiftOperation, 'metadata'>> & { meta?: Partial<QueuedOrderMetadata> } = {},
): PendingCashShiftOperation {
  const { meta, ...rest } = overrides
  return {
    kind: 'cash-shift-operation',
    id,
    operation,
    userId: 'user-1',
    storeId: 'store-1',
    metadata: metadata(operation.occurredAt, meta),
    ...rest,
  }
}

const asSale = (item: PendingOrder): OfflineSyncItem => ({ type: 'sale', item })
const asOp = (item: PendingCashShiftOperation): OfflineSyncItem => ({ type: 'cash-shift-operation', item })
const ids = (items: OfflineSyncItem[]) => items.map((entry) => entry.item.id)

describe('selectCashShiftOperationCandidates', () => {
  const options = { now: NOW, userId: 'user-1', storeId: 'store-1' }

  it('keeps only the operations of the current cashier and store', () => {
    const mine = op('mine', openOp(REF, '2026-11-15T10:00:00Z'))
    const otherUser = op('other-user', openOp(OTHER_REF, '2026-11-15T10:00:00Z'), { userId: 'user-2' })
    const otherStore = op('other-store', movementOp({ shiftId: 's1' }, '2026-11-15T10:00:00Z'), { storeId: 'store-2' })

    expect(selectCashShiftOperationCandidates([mine, otherUser, otherStore], options).map((o) => o.id)).toEqual(['mine'])
  })

  it('no logged-in cashier or no store selected: nothing', () => {
    const mine = op('mine', openOp(REF, '2026-11-15T10:00:00Z'))
    expect(selectCashShiftOperationCandidates([mine], { ...options, userId: null })).toEqual([])
    expect(selectCashShiftOperationCandidates([mine], { ...options, storeId: null })).toEqual([])
  })

  it('same due rule as the sales: pending, failed with its retry due, stuck in "syncing"; never in review', () => {
    const at = '2026-11-15T10:00:00Z'
    const operations = [
      op('pending', movementOp({ shiftId: 's1' }, at)),
      op('failed-due', movementOp({ shiftId: 's1' }, at), { meta: { status: 'failed', nextRetryAt: '2026-11-15T11:59:00Z' } }),
      op('failed-no-retry-at', movementOp({ shiftId: 's1' }, at), { meta: { status: 'failed', nextRetryAt: null } }),
      op('failed-later', movementOp({ shiftId: 's1' }, at), { meta: { status: 'failed', nextRetryAt: '2026-11-15T12:05:00Z' } }),
      op('syncing-stale', movementOp({ shiftId: 's1' }, at), { meta: { status: 'syncing', lastAttemptAt: '2026-11-15T11:00:00Z' } }),
      op('syncing-now', movementOp({ shiftId: 's1' }, at), { meta: { status: 'syncing', lastAttemptAt: '2026-11-15T11:59:59Z' } }),
      op('review', movementOp({ shiftId: 's1' }, at), { meta: { status: 'requires_review' } }),
    ]

    expect(selectCashShiftOperationCandidates(operations, options).map((o) => o.id)).toEqual([
      'pending',
      'failed-due',
      'failed-no-retry-at',
      'syncing-stale',
    ])
  })
})

describe('planOfflineSync', () => {
  it('without shift operations returns the sales exactly as selectSyncCandidates gave them (POS without cash registers)', () => {
    const queue = [
      sale('late', '2026-11-15T11:00:00Z'),
      sale('early', '2026-11-15T09:00:00Z'),
      sale('other-user', '2026-11-15T08:00:00Z', {}, { userId: 'user-2' }),
    ]
    const { toSync } = selectSyncCandidates(queue, { now: NOW, userId: 'user-1', storeId: 'store-1' })

    const plan = planOfflineSync(toSync, [])

    expect(plan.every((entry) => entry.type === 'sale')).toBe(true)
    expect(plan.map((entry) => entry.item)).toEqual(toSync)
  })

  it('with shift operations goes by device time: opening, its sales and movements, then its close', () => {
    const open = op(REF, openOp(REF, '2026-11-15T09:00:00Z'))
    const close = op('close', closeOp({ clientReferenceId: REF }, '2026-11-15T11:00:00Z'))
    const movement = op('movement', movementOp({ clientReferenceId: REF }, '2026-11-15T10:30:00Z'))
    const sale1 = sale('sale-1', '2026-11-15T09:30:00Z', { cashShiftClientReferenceId: REF })
    const sale2 = sale('sale-2', '2026-11-15T10:00:00Z', { cashShiftClientReferenceId: REF })

    // Given in the "wrong" order on purpose: sales first, close before its opening
    const plan = planOfflineSync([sale2, sale1], [close, movement, open])

    expect(ids(plan)).toEqual([REF, 'sale-1', 'sale-2', 'movement', 'close'])
  })

  it('equal device times keep the given order (operations before sales)', () => {
    const at = '2026-11-15T09:00:00Z'
    const open = op(REF, openOp(REF, at))
    const saleSameTime = sale('sale', at, { cashShiftClientReferenceId: REF })

    expect(ids(planOfflineSync([saleSameTime], [open]))).toEqual([REF, 'sale'])
  })

  it('an unreadable device time sorts first instead of breaking the round', () => {
    const open = op(REF, openOp(REF, '2026-11-15T09:00:00Z'))
    const broken = sale('broken', 'not-a-date')

    expect(ids(planOfflineSync([broken], [open]))).toEqual(['broken', REF])
  })
})

describe('isWaitingOnCashShift', () => {
  const open = op(REF, openOp(REF, '2026-11-15T09:00:00Z'))
  const saleOfRef = sale('sale-ref', '2026-11-15T09:30:00Z', { cashShiftClientReferenceId: REF })
  const movementOfRef = op('movement-ref', movementOp({ clientReferenceId: REF }, '2026-11-15T10:00:00Z'))
  const closeOfRef = op('close-ref', closeOp({ clientReferenceId: REF }, '2026-11-15T11:00:00Z'))

  it('a sale, a movement and a close of an offline shift wait for its opening', () => {
    const outstanding = [asOp(open), asSale(saleOfRef), asOp(movementOfRef), asOp(closeOfRef)]

    expect(isWaitingOnCashShift(asSale(saleOfRef), outstanding)).toBe(true)
    expect(isWaitingOnCashShift(asOp(movementOfRef), outstanding)).toBe(true)
    expect(isWaitingOnCashShift(asOp(closeOfRef), outstanding)).toBe(true)
  })

  it('the opening holds its shift back even in review (until it is retried or removed)', () => {
    const openInReview = op(REF, openOp(REF, '2026-11-15T09:00:00Z'), { meta: { status: 'requires_review' } })
    const outstanding = [asOp(openInReview), asSale(saleOfRef)]

    expect(isWaitingOnCashShift(asSale(saleOfRef), outstanding)).toBe(true)
    // Removed from the queue: the sale goes
    expect(isWaitingOnCashShift(asSale(saleOfRef), [asSale(saleOfRef)])).toBe(false)
  })

  it('the opening itself waits for nothing of its own shift', () => {
    const outstanding = [asOp(open), asSale(saleOfRef), asOp(closeOfRef)]
    expect(isWaitingOnCashShift(asOp(open), outstanding)).toBe(false)
  })

  it('a close waits for the sales and movements of its shift made before it, not for later ones', () => {
    const closeOfId = op('close-id', closeOp({ shiftId: 'shift-1' }, '2026-11-15T11:00:00Z'))
    const earlierSale = sale('earlier', '2026-11-15T10:00:00Z', { cashShiftId: 'shift-1' })
    const laterSale = sale('later', '2026-11-15T12:00:00Z', { cashShiftId: 'shift-1' })
    const earlierMovement = op('earlier-mov', movementOp({ shiftId: 'shift-1' }, '2026-11-15T10:30:00Z'))

    expect(isWaitingOnCashShift(asOp(closeOfId), [asOp(closeOfId), asSale(earlierSale)])).toBe(true)
    expect(isWaitingOnCashShift(asOp(closeOfId), [asOp(closeOfId), asOp(earlierMovement)])).toBe(true)
    expect(isWaitingOnCashShift(asOp(closeOfId), [asOp(closeOfId), asSale(laterSale)])).toBe(false)
  })

  it('a sale or movement in review does not hold the close back', () => {
    const closeOfId = op('close-id', closeOp({ shiftId: 'shift-1' }, '2026-11-15T11:00:00Z'))
    const saleInReview = sale('review', '2026-11-15T10:00:00Z', { cashShiftId: 'shift-1' }, { meta: { status: 'requires_review' } })

    expect(isWaitingOnCashShift(asOp(closeOfId), [asOp(closeOfId), asSale(saleInReview)])).toBe(false)
  })

  it('items of another shift never hold back', () => {
    const closeOfId = op('close-id', closeOp({ shiftId: 'shift-1' }, '2026-11-15T11:00:00Z'))
    const otherShiftSale = sale('other', '2026-11-15T10:00:00Z', { cashShiftId: 'shift-2' })
    const otherOpen = op(OTHER_REF, openOp(OTHER_REF, '2026-11-15T08:00:00Z'))

    expect(isWaitingOnCashShift(asOp(closeOfId), [asOp(closeOfId), asSale(otherShiftSale), asOp(otherOpen)])).toBe(false)
  })

  it('a sale or a movement of a server shift waits for nothing (a close of its shift does not hold them)', () => {
    const saleOfId = sale('sale-id', '2026-11-15T12:00:00Z', { cashShiftId: 'shift-1' })
    const closeOfId = op('close-id', closeOp({ shiftId: 'shift-1' }, '2026-11-15T11:00:00Z'))

    expect(isWaitingOnCashShift(asSale(saleOfId), [asSale(saleOfId), asOp(closeOfId)])).toBe(false)
  })

  it('a sale without shift ("sin caja") never waits', () => {
    const noShift = sale('no-shift', '2026-11-15T09:30:00Z')
    expect(isWaitingOnCashShift(asSale(noShift), [asOp(open), asSale(noShift)])).toBe(false)
  })

  it('an opening waits for an earlier close of the same cashier that is still on the device (review 2, finding 3)', () => {
    const previousClose = op('prev-close', closeOp({ shiftId: 'old-shift' }, '2026-11-15T08:00:00Z'))
    const newOpen = op(OTHER_REF, openOp(OTHER_REF, '2026-11-15T08:30:00Z'))

    expect(isWaitingOnCashShift(asOp(newOpen), [asOp(previousClose), asOp(newOpen)])).toBe(true)
  })

  it('an opening does not wait for a close in review, nor for a later close', () => {
    const closeInReview = op('prev-close', closeOp({ shiftId: 'old-shift' }, '2026-11-15T08:00:00Z'), { meta: { status: 'requires_review' } })
    const laterClose = op('later-close', closeOp({ shiftId: 'old-shift' }, '2026-11-15T09:00:00Z'))
    const newOpen = op(OTHER_REF, openOp(OTHER_REF, '2026-11-15T08:30:00Z'))

    expect(isWaitingOnCashShift(asOp(newOpen), [asOp(closeInReview), asOp(newOpen)])).toBe(false)
    expect(isWaitingOnCashShift(asOp(newOpen), [asOp(laterClose), asOp(newOpen)])).toBe(false)
  })
})

describe('withRecordedCashShiftId', () => {
  it('gives the server id to a sale and to the operations of that offline shift', () => {
    const saleOfRef = sale('sale-ref', '2026-11-15T09:30:00Z', { cashShiftClientReferenceId: REF })
    const closeOfRef = op('close-ref', closeOp({ clientReferenceId: REF }, '2026-11-15T11:00:00Z'))

    const rewrittenSale = withRecordedCashShiftId(asSale(saleOfRef), REF, 'shift-new')
    const rewrittenClose = withRecordedCashShiftId(asOp(closeOfRef), REF, 'shift-new')

    expect(rewrittenSale?.type === 'sale' && rewrittenSale.item.orderData.cashShiftId).toBe('shift-new')
    expect(rewrittenSale?.type === 'sale' && rewrittenSale.item.orderData.cashShiftClientReferenceId).toBe(REF)
    expect(rewrittenClose?.type === 'cash-shift-operation' && rewrittenClose.item.operation.kind === 'close' && rewrittenClose.item.operation.shift)
      .toEqual({ shiftId: 'shift-new', clientReferenceId: REF })
    expect(rewrittenSale && cashShiftKeyOfItem(rewrittenSale)).toBe('id:shift-new')
    // The original is not mutated
    expect(saleOfRef.orderData.cashShiftId).toBeUndefined()
  })

  it('leaves alone the opening, other shifts and items that already have an id', () => {
    const open = op(REF, openOp(REF, '2026-11-15T09:00:00Z'))
    const otherShift = sale('other', '2026-11-15T09:30:00Z', { cashShiftClientReferenceId: OTHER_REF })
    const alreadyId = sale('already', '2026-11-15T09:30:00Z', { cashShiftId: 'shift-x', cashShiftClientReferenceId: REF })

    expect(withRecordedCashShiftId(asOp(open), REF, 'shift-new')).toBeNull()
    expect(withRecordedCashShiftId(asSale(otherShift), REF, 'shift-new')).toBeNull()
    expect(withRecordedCashShiftId(asSale(alreadyId), REF, 'shift-new')).toBeNull()
  })
})

describe('cashShiftKeyOfItem', () => {
  it('id first, then the reference, null without a shift', () => {
    expect(cashShiftKeyOfItem(asSale(sale('a', 'x', { cashShiftId: 's1', cashShiftClientReferenceId: REF })))).toBe('id:s1')
    expect(cashShiftKeyOfItem(asSale(sale('b', 'x', { cashShiftClientReferenceId: REF })))).toBe(`ref:${REF}`)
    expect(cashShiftKeyOfItem(asSale(sale('c', 'x')))).toBeNull()
    expect(cashShiftKeyOfItem(asOp(op(REF, openOp(REF, 'x'))))).toBe(`ref:${REF}`)
    expect(cashShiftKeyOfItem(asOp(op('m', movementOp({ shiftId: 's1', clientReferenceId: REF }, 'x'))))).toBe('id:s1')
  })
})

describe('classifyCashShiftSyncError', () => {
  it('retries no answer, an expired session, a lock timeout and the two-registers race of one person', () => {
    expect(classifyCashShiftSyncError({ kind: 'no-response' })).toBe('retry')
    expect(classifyCashShiftSyncError({ kind: 'response', message: undefined })).toBe('retry')
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED })).toBe('retry')
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.BUSY })).toBe('retry')
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_ALREADY_OPEN })).toBe('retry')
  })

  it('sends any other answer to review (no permission, register gone, shift not open)', () => {
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN })).toBe('review')
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE })).toBe('review')
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN })).toBe('review')
  })
})
