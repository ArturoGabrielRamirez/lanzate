import { CashShiftCloseKind } from '@prisma/client';

import { lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { listOpenCashShiftsOfStoreData } from '@/features/cash-registers/data/list-open-cash-shifts-of-store.data';
import { runCashLifecycleTransactionData } from '@/features/cash-registers/data/run-cash-lifecycle-transaction.data';
import { autoCloseCashShiftService } from '@/features/cash-registers/services/auto-close-cash-shift.service';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';

/**
 * Auto Close Store Cash Shifts Service
 *
 * Spec §4.12 "Cierre automático" (T16): the abandoned-store cron closes every
 * open shift of the store without a count (`AUTO_STORE_CLOSED`) — there is no
 * owner left to close them — BEFORE it takes the store `FOR UPDATE`.
 *
 * One transaction per shift, each with the order of §4.0: store KEY SHARE →
 * register NO KEY UPDATE → shift NO KEY UPDATE → close without a count. Never
 * inside the store's own transaction: whoever holds the store `FOR UPDATE`
 * must not wait for a register or a shift (§4.0, point 2).
 *
 * A shift that fails to close is logged and skipped, not thrown: the cron
 * re-reads the store's open shifts inside its own transaction and, if any is
 * left (this failure, or someone opened one meanwhile), does not close that
 * store on this run — the next run retries.
 *
 * @param actorUserId - who the activity log names; the cron passes the store's owner, as it does for `STORE_DELETED`.
 */
export async function autoCloseStoreCashShiftsService(storeId: string, actorUserId: string): Promise<void> {
  let openShifts: Awaited<ReturnType<typeof listOpenCashShiftsOfStoreData>>;
  try {
    openShifts = await listOpenCashShiftsOfStoreData(storeId);
  } catch (e) {
    // The store's own transaction re-reads its open shifts, so skipping here only defers the store to the next run.
    console.error('[autoCloseStoreCashShiftsService] Open shifts read error:', storeId, e);
    return;
  }

  for (const openShift of openShifts) {
    try {
      const closed = await runCashLifecycleTransactionData(async (tx) => {
        await lockStoreForCashData(tx, storeId);
        return autoCloseCashShiftService(tx, openShift.shiftId, CashShiftCloseKind.AUTO_STORE_CLOSED);
      });

      // Null: someone else closed it between the list and the lock. Nothing to notify.
      if (!closed) continue;

      notifyCashEvent({
        kind: 'SHIFT_AUTO_CLOSED',
        storeId,
        actorUserId,
        shiftId: closed.shiftId,
        closeKind: closed.closeKind,
        cashierUserId: openShift.cashierUserId,
        closingExpectedCash: closed.closingExpectedCash,
      });
    } catch (e) {
      console.error('[autoCloseStoreCashShiftsService] Shift close error:', openShift.shiftId, e);
    }
  }
}
