import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftData } from '@/features/cash-registers/data/cash-locks.data';
import type {
  CashActorContext,
  LockShiftForPaymentChangeInput,
  LockShiftForPaymentChangeResult,
} from '@/features/cash-registers/types/cash-registers.types';

/** Who may change a payment when the caller doesn't say: only the shift's own cashier. */
const NO_CASH_ACTOR: CashActorContext = { isOwner: false, canOperate: false, canRecordMovements: false, isSupervisor: false };

/**
 * Lock Shift For Payment Change
 *
 * R6 of the cash registers spec (§4.9), for the paths that change or void a
 * payment that already belongs to a shift (change the method, void it):
 * - the payment's shift is taken `FOR SHARE` (order → shift SHARE → rows, §4.0);
 * - OPEN: only its cashier, the owner or a supervisor (`SHIFT_PAYMENT_LOCKED`);
 * - CLOSED: only the owner or a supervisor (`SHIFT_CLOSED_PAYMENT_LOCKED`), and
 *   a `reason` is mandatory (`ADJUSTMENT_REASON_REQUIRED`); the caller then
 *   writes the adjustment rows (`closed: true`).
 *
 * `null` when the payment has no shift ("sin caja") or the row is gone: the
 * path goes on as before. Must run inside the caller's transaction, after the
 * order lock and before anything is written.
 */
export async function lockShiftForPaymentChange(input: LockShiftForPaymentChangeInput): Promise<LockShiftForPaymentChangeResult | null> {
  const { tx, cashShiftId, actorUserId, reason } = input;
  if (!cashShiftId) return null;

  const actor = input.actor ?? NO_CASH_ACTOR;
  const shift = await lockCashShiftData(tx, cashShiftId, 'SHARE');
  if (!shift) return null;

  if (shift.status === 'OPEN') {
    const isCashier = shift.openedByUserId === actorUserId;
    if (!isCashier && !actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
    return { shiftId: shift.id, closed: false };
  }

  if (!actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
  if (!reason?.trim()) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);
  return { shiftId: shift.id, closed: true };
}
