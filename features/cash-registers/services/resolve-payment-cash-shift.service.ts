import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftData, lockOpenShiftOfUserData } from '@/features/cash-registers/data/cash-locks.data';
import type {
  ResolvePaymentCashShiftInput,
  ResolvePaymentCashShiftResult,
} from '@/features/cash-registers/types/cash-registers.types';

const NO_SHIFT: ResolvePaymentCashShiftResult = { shiftId: null, shiftStatus: null, warnings: [] };

/**
 * Resolve Payment Cash Shift
 *
 * Which shift a payment (or a cash refund) belongs to — spec §4.0, "Resolver
 * el turno de un pago", one branch per row of that table. Used by the POS
 * sale (`channel: 'POS'`), the later payment (`'COUNTER'`) and, from stage 8a,
 * the local refund (`'REFUND'`).
 *
 * Lock order (§4.0): called AFTER the order (sales paths take it first) and
 * the branches, and BEFORE the sale number: the shift is taken `FOR SHARE`
 * (`lockOpenShiftOfUserData`, or `lockCashShiftData` offline), a leaf for the
 * sales paths — nothing that takes a branch, a variant or stock comes after it
 * in a cash path. It reads nothing before that: the caller already read
 * `settings` (with the release flag applied, §4.18).
 *
 * Online it throws on a rule the person can fix (open the register, sell from
 * the register's branch, reload); offline it never throws (the goods already
 * left): an unknown or foreign shift, or a missing one under `REQUIRED`,
 * becomes a warning on the sale and the payment stays "sin caja".
 */
export async function resolvePaymentCashShift(input: ResolvePaymentCashShiftInput): Promise<ResolvePaymentCashShiftResult> {
  const { tx, storeId, actorUserId, actor, settings, channel, hasCash, branchId, offline, expectedShiftId } = input;

  // "Sin cajas" (also the effective mode with the flag off): nothing else is looked at
  if (settings.mode === 'DISABLED') return NO_SHIFT;

  if (offline) return resolveOffline(input);

  const open = await lockOpenShiftOfUserData(tx, storeId, actorUserId);

  if (open) {
    if (channel === 'POS') {
      if (branchId && branchId !== open.branchId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH);
      if (expectedShiftId !== undefined && expectedShiftId !== open.id) {
        throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);
      }
    }
    return { shiftId: open.id, shiftStatus: 'OPEN', warnings: [] };
  }

  // The actor has no open shift
  if (channel === 'POS') {
    if (settings.mode === 'REQUIRED' && !actor.isOwner) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED);
    // The screen believed in a shift that closed meanwhile: reload before selling "sin caja"
    if (typeof expectedShiftId === 'string') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);
    return NO_SHIFT;
  }

  if (channel === 'COUNTER') {
    // P3 (b): only cash needs the register, and only a `REQUIRED` store insists
    if (hasCash && settings.mode === 'REQUIRED' && !actor.isOwner) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
    }
    return NO_SHIFT;
  }

  // REFUND from the drawer: an employee needs a shift in `OPTIONAL` and `REQUIRED` alike (§6);
  // the owner refunds "sin caja" (T15)
  if (hasCash && !actor.isOwner) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
  return NO_SHIFT;
}

/** The offline rows of the table: never throws, the sale is already done. */
async function resolveOffline(input: ResolvePaymentCashShiftInput): Promise<ResolvePaymentCashShiftResult> {
  const { tx, storeId, actorUserId, actor, settings, offline } = input;
  const expectedShiftId = offline?.expectedShiftId ?? null;

  if (expectedShiftId) {
    const shift = await lockCashShiftData(tx, expectedShiftId, 'SHARE');
    // The shift of this person at this store, open or already closed, even if it is
    // another branch than the sale's: the money went into that drawer (§8)
    if (shift && shift.storeId === storeId && shift.openedByUserId === actorUserId && shift.status !== 'CONFLICT') {
      return { shiftId: shift.id, shiftStatus: shift.status, warnings: [] };
    }
    return { shiftId: null, shiftStatus: null, warnings: [{ code: 'CASH_SHIFT_UNKNOWN' }] };
  }

  if (settings.mode === 'REQUIRED' && !actor.isOwner) {
    return { shiftId: null, shiftStatus: null, warnings: [{ code: 'CASH_SHIFT_MISSING' }] };
  }
  return NO_SHIFT;
}
