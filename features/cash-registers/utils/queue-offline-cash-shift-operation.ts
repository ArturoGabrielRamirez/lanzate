'use client';

import type {
  OfflineCashShiftOperation,
  QueuedCashShiftCloseState,
} from '@/features/cash-registers/types/cash-registers.types';
import { CASH_SHIFT_CLOSE_SUPERSEDED_ERROR, OFFLINE_QUEUE_CHANGED_EVENT } from '@/features/sales/constants/offline-queue';
import {
  enqueuePendingCashShiftOperation,
  listPendingCashShiftOperations,
} from '@/features/sales/data/pending-cash-shift-operations.data';
import { listPendingOrders } from '@/features/sales/data/pending-orders-queue.data';
import type { PendingCashShiftOperation } from '@/features/sales/types/offline-queue.types';
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id';
import { cashShiftKeyOfItem } from '@/features/sales/utils/plan-offline-sync';

/**
 * Queue Offline Cash Shift Operation
 *
 * Stage 19 (spec §4.16): saves a shift operation made without connection in
 * the POS queue (the same IndexedDB as the queued sales) and wakes up the
 * sync. Waits for the write and answers whether it worked: if it failed the
 * caller says so and keeps the dialog open — never a false "saved".
 * An opening is stored under its `clientReferenceId`.
 */
export async function queueOfflineCashShiftOperation(operation: OfflineCashShiftOperation): Promise<boolean> {
  try {
    const userId = await getQueueOwnerId();
    if (!userId) return false;
    await enqueuePendingCashShiftOperation({
      kind: 'cash-shift-operation',
      id: operation.kind === 'open' ? operation.clientReferenceId : crypto.randomUUID(),
      operation,
      userId,
      storeId: operation.storeId,
      metadata: {
        timestamp: operation.occurredAt,
        retryCount: 0,
        status: 'pending',
        error: null,
        lastAttemptAt: null,
        nextRetryAt: null,
      },
    });
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(OFFLINE_QUEUE_CHANGED_EVENT));
  return true;
}

/** Whether the browser says there is no connection (an online browser can still get no answer). */
export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

/**
 * Stage 19 correction (review 1, finding 1): whether the device queue still
 * holds sales or shift operations of this server shift. With any, the POS
 * queues the close too, even online: the sync uploads it after them, so the
 * close counts them (otherwise its movements would reach a closed shift).
 * A queue that cannot be read counts as empty.
 */
export async function hasQueuedItemsOfCashShift(shiftId: string): Promise<boolean> {
  if (!shiftId) return false;
  const key = `id:${shiftId}`;
  try {
    const [sales, operations] = await Promise.all([listPendingOrders(), listPendingCashShiftOperations()]);
    return (
      sales.some((item) => cashShiftKeyOfItem({ type: 'sale', item }) === key) ||
      operations.some((item) => cashShiftKeyOfItem({ type: 'cash-shift-operation', item }) === key)
    );
  } catch {
    return false;
  }
}

/**
 * Stage 19 correction (minor 2 of the previous round): the shifts this user
 * still has a close queued for at this store, as `id:<shiftId>` /
 * `ref:<clientReferenceId>` keys. The POS does not show those as open while
 * the server, which has not received the close yet, still answers them
 * open. A queue that cannot be read counts as empty.
 *
 * Review 2, finding 4: a close that found its shift already closed by
 * someone else stays in the queue (in review) but hides nothing: that shift
 * is closed on the server.
 */
export async function listQueuedCashShiftCloseKeys(userId: string | null, storeId: string): Promise<Set<string>> {
  try {
    const operations = await listQueuedClosesOf(userId, storeId);
    const keys = operations
      .map((item) => cashShiftKeyOfItem({ type: 'cash-shift-operation', item }))
      .filter((key): key is string => key !== null);
    return new Set(keys);
  } catch {
    return new Set();
  }
}

/**
 * The closes this user has queued at this store, except the ones that found
 * their shift already closed by someone else (review 2, finding 4: those
 * stay in review only so the cashier sees the count that was not recorded).
 * Throws when the queue cannot be read: each caller decides what that means.
 */
async function listQueuedClosesOf(userId: string | null, storeId: string): Promise<PendingCashShiftOperation[]> {
  const operations = await listPendingCashShiftOperations();
  return operations.filter(
    (item) =>
      item.operation.kind === 'close' &&
      item.userId === userId &&
      item.storeId === storeId &&
      item.metadata.error !== CASH_SHIFT_CLOSE_SUPERSEDED_ERROR,
  );
}

/**
 * Stage 19 correction (review 2, finding 3): whether this user still has a
 * close of an earlier shift in this store's queue, for the open dialog.
 * `pending`: still uploading (an opening queued now waits for it,
 * `isWaitingOnCashShift`); `review`: the server rejected it and it needs the
 * cashier (retry or remove) before another shift can open without clashing
 * with the old one, still open on the server. With both, `review` wins.
 * A queue that cannot be read counts as empty.
 */
export async function getQueuedCashShiftCloseState(userId: string | null, storeId: string): Promise<QueuedCashShiftCloseState> {
  try {
    const closes = await listQueuedClosesOf(userId, storeId);
    if (closes.some((item) => item.metadata.status === 'requires_review')) return 'review';
    return closes.length > 0 ? 'pending' : 'none';
  } catch {
    return 'none';
  }
}
