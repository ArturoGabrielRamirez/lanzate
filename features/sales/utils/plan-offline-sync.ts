import { OFFLINE_SYNCING_STALE_MS } from '@/features/sales/constants/pos-order'
import type {
  OfflineSyncItem,
  PendingCashShiftOperation,
  PendingOrder,
  QueuedOrderMetadata,
  SelectSyncCandidatesOptions,
} from '@/features/sales/types/offline-queue.types'

/**
 * The shift a queued item belongs to, as a key: `id:<shiftId>` when the
 * device knew the server id, `ref:<clientReferenceId>` for a shift opened
 * without connection. `null` = the item has no shift (a sale "sin caja").
 */
export function cashShiftKeyOfItem(entry: OfflineSyncItem): string | null {
  if (entry.type === 'sale') {
    const { cashShiftId, cashShiftClientReferenceId } = entry.item.orderData
    if (cashShiftId) return `id:${cashShiftId}`
    return cashShiftClientReferenceId ? `ref:${cashShiftClientReferenceId}` : null
  }
  const operation = entry.item.operation
  if (operation.kind === 'open') return `ref:${operation.clientReferenceId}`
  if (operation.shift.shiftId) return `id:${operation.shift.shiftId}`
  return operation.shift.clientReferenceId ? `ref:${operation.shift.clientReferenceId}` : null
}

function timestampOf(entry: OfflineSyncItem): number {
  const parsed = Date.parse(entry.item.metadata.timestamp)
  return Number.isNaN(parsed) ? 0 : parsed
}

/** Same rule as `selectSyncCandidates`: pending, failed with its retry due, or stuck in "syncing". */
function isDue(metadata: QueuedOrderMetadata, now: Date): boolean {
  const { status, nextRetryAt, lastAttemptAt } = metadata
  if (status === 'pending') return true
  if (status === 'failed') return !nextRetryAt || Date.parse(nextRetryAt) <= now.getTime()
  if (status === 'syncing') return !lastAttemptAt || now.getTime() - Date.parse(lastAttemptAt) > OFFLINE_SYNCING_STALE_MS
  return false
}

/** The shift operations of the current cashier and store that are due now (same rule as the sales). */
export function selectCashShiftOperationCandidates(
  operations: PendingCashShiftOperation[],
  { now, userId, storeId, storeScope = 'selected' }: SelectSyncCandidatesOptions,
): PendingCashShiftOperation[] {
  return operations.filter(
    (operation) =>
      operation.userId === userId &&
      (storeScope === 'any' || operation.storeId === storeId) &&
      isDue(operation.metadata, now),
  )
}

/**
 * Plan Offline Sync
 *
 * Cash registers stage 19 (spec §4.16): the order of one sync round. Without
 * a shift operation on the device the sales keep exactly the order and the
 * selection they had (`selectSyncCandidates`) — a POS without cash registers
 * syncs as before. With shift operations, sales and operations go by the
 * time they were made on the device (stable for equal times): an opening
 * before the sales and movements of its shift, which come before its close.
 * `isWaitingOnCashShift` then holds back, during the round, what still
 * depends on something earlier that did not go through.
 */
export function planOfflineSync(
  saleCandidates: PendingOrder[],
  operationCandidates: PendingCashShiftOperation[],
): OfflineSyncItem[] {
  const sales: OfflineSyncItem[] = saleCandidates.map((item) => ({ type: 'sale', item }))
  if (operationCandidates.length === 0) return sales

  const operations: OfflineSyncItem[] = operationCandidates.map((item) => ({ type: 'cash-shift-operation', item }))
  return [...operations, ...sales]
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => timestampOf(a.entry) - timestampOf(b.entry) || a.index - b.index)
    .map(({ entry }) => entry)
}

/**
 * Whether a queued item has to wait for another item of the same shift that
 * is still on the device and not in review:
 * - a sale, a movement or a close of a shift opened without connection waits
 *   for that opening (the server translates the reference only once the
 *   opening is recorded);
 * - a close also waits for every sale, movement and opening of its shift
 *   made before it, so the close counts them (otherwise they would arrive as
 *   late sales of a closed shift).
 * - an opening waits for every close of the same cashier and store made
 *   before it (review 2, finding 3): otherwise the server would still find
 *   the old shift open and record the opening as a false `CONFLICT`.
 *   `outstanding` only holds this cashier's items at this store.
 * A sale or a movement in review does not hold the close back: it needs the
 * cashier, and once retried it is recorded like a late one. A close in
 * review does not hold an opening back either. An opening in review does
 * hold its shift back until it is retried or removed.
 */
export function isWaitingOnCashShift(entry: OfflineSyncItem, outstanding: OfflineSyncItem[]): boolean {
  const key = cashShiftKeyOfItem(entry)
  if (!key) return false
  const isClose = entry.type === 'cash-shift-operation' && entry.item.operation.kind === 'close'
  const isOpen = entry.type === 'cash-shift-operation' && entry.item.operation.kind === 'open'
  const time = timestampOf(entry)
  if (isOpen) {
    return outstanding.some(
      (other) =>
        other.item.id !== entry.item.id &&
        other.type === 'cash-shift-operation' &&
        other.item.operation.kind === 'close' &&
        other.item.metadata.status !== 'requires_review' &&
        timestampOf(other) <= time,
    )
  }

  return outstanding.some((other) => {
    if (other.item.id === entry.item.id) return false
    if (cashShiftKeyOfItem(other) !== key) return false
    const otherIsOpen = other.type === 'cash-shift-operation' && other.item.operation.kind === 'open'
    // The opening holds its shift back even in review: without it the rest
    // would go "sin caja" or not apply. Removing it from the queue lets them go.
    if (otherIsOpen) return true
    if (other.item.metadata.status === 'requires_review') return false
    const otherIsClose = other.type === 'cash-shift-operation' && other.item.operation.kind === 'close'
    return isClose && !otherIsClose && timestampOf(other) <= time
  })
}

/**
 * After an opening made without connection was recorded: the items of that
 * shift carry its server id from now on (in the queue and in this round), so
 * the keys of the opening's reference and of the id meet.
 */
export function withRecordedCashShiftId(entry: OfflineSyncItem, clientReferenceId: string, shiftId: string): OfflineSyncItem | null {
  if (entry.type === 'sale') {
    if (entry.item.orderData.cashShiftClientReferenceId !== clientReferenceId || entry.item.orderData.cashShiftId) return null
    return { type: 'sale', item: { ...entry.item, orderData: { ...entry.item.orderData, cashShiftId: shiftId } } }
  }
  const operation = entry.item.operation
  if (operation.kind === 'open' || operation.shift.clientReferenceId !== clientReferenceId || operation.shift.shiftId) return null
  return {
    type: 'cash-shift-operation',
    item: { ...entry.item, operation: { ...operation, shift: { ...operation.shift, shiftId } } },
  }
}
