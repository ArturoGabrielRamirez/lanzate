import { CASH_ALERT_PERMISSION } from '@/features/cash-registers/constants/cash-registers.constants';
import { claimStaleCashShiftAlertData, listUnalertedStaleCashShiftsData } from '@/features/cash-registers/data/claim-stale-cash-shifts.data';
import { getCashAlertContextData } from '@/features/cash-registers/data/get-cash-alert-context.data';
import type {
  NotifyStaleCashShiftsInput,
  NotifyStaleCashShiftsResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { fireNotification } from '@/features/notifications/utils/fire-notification';

/**
 * Notify Stale Cash Shifts Service
 *
 * Spec §4.13, S11: a shift still open after `staleAfterMs` sends one
 * `CASH_REGISTER_ALERT` (`STALE_SHIFT`) to the owner and the supervisors.
 * Called by the `/api/sales/expire-reservations` cron (every 10 minutes), so
 * it must be safe to run again and again: the shift's `stale_alerted_at` is
 * claimed with a conditional update, and only the run that wins it sends the
 * alert. A store outside the release flag is skipped (it has no shifts anyway).
 *
 * `now` and `staleAfterMs` are parameters, so a test can use a short
 * threshold without touching `opened_at`.
 *
 * One shift failing does not stop the others: it is logged and the loop goes
 * on (its alert, already claimed, is not retried — the card on the screens
 * still lists the shift).
 */
export async function notifyStaleCashShiftsService({ now, staleAfterMs }: NotifyStaleCashShiftsInput): Promise<NotifyStaleCashShiftsResult> {
  const openedBefore = new Date(now - staleAfterMs);
  const candidates = (await listUnalertedStaleCashShiftsData(openedBefore)).filter((shift) => isCashRegistersAvailable(shift.storeId));

  let alerted = 0;

  for (const candidate of candidates) {
    try {
      const claimed = await claimStaleCashShiftAlertData(candidate.id, openedBefore, new Date(now));
      if (!claimed) continue;

      const context = await getCashAlertContextData(candidate.storeId, { shiftId: candidate.id });
      if (!context) continue;

      fireNotification({
        storeId: candidate.storeId,
        type: 'CASH_REGISTER_ALERT',
        permission: CASH_ALERT_PERMISSION,
        payload: {
          kind: 'STALE_SHIFT',
          shiftId: candidate.id,
          registerName: context.registerName,
          branchName: context.branchName,
          cashierName: context.cashierName,
        },
      });
      alerted += 1;
    } catch (e) {
      console.error('[notifyStaleCashShiftsService] Shift error:', candidate.id, e);
    }
  }

  return { checked: candidates.length, alerted };
}
