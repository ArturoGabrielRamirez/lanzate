import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { withConflictClosedAtData } from '@/features/cash-registers/data/close-cash-shift.data';
import {
  createCashShiftCountCorrectionData,
  getCurrentCountedCashData,
} from '@/features/cash-registers/data/correct-cash-shift-count.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type {
  CashShiftActor,
  CorrectCashShiftCountInput,
  CorrectCashShiftCountResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashShiftClosed } from '@/features/cash-registers/utils/is-cash-shift-still-open';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

/**
 * Correct Cash Shift Count Service
 *
 * Spec §4.6. Lock order (§4.0 table, "Corregir conteo"): store KEY SHARE →
 * shift NO KEY UPDATE → insert the correction with the count in force (the
 * latest correction, or the close's) and the new one. Two corrections of the
 * same shift wait for each other on the shift, so each one's "previous" is
 * the other's "corrected". The shift and the register's `lastClosedCash` are
 * never touched: a closed shift is never rewritten (§7), and what was left in
 * the register was already counted by the next shift.
 *
 * Stage 19: a "choque sin conexión" (`CONFLICT`) already closed counts as
 * closed (`isCashShiftClosed`), and one not closed yet as open.
 *
 * Permission: a supervisor (the owner included), checked here too — the
 * action already asked for `can_supervise_cash_registers`.
 */
export async function correctCashShiftCountService(
  input: CorrectCashShiftCountInput,
  actor: CashShiftActor,
): Promise<CorrectCashShiftCountResult> {
  if (!actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const locked = await lockCashShiftData(tx, input.shiftId, 'NO KEY UPDATE');
    if (!locked || locked.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    // Stage 19 (review 2, minor 7): a closed `CONFLICT` shift is corrected
    // like a `CLOSED` one. Its `closedAt` is read under the lock just taken
    // (only for a `CONFLICT` row: a `CLOSED` one runs the same queries as before).
    const shift = await withConflictClosedAtData(tx, locked);
    if (!isCashShiftClosed(shift)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_CLOSED);

    const previousCountedCash = await getCurrentCountedCashData(tx, input.shiftId);

    const correction = await createCashShiftCountCorrectionData(tx, {
      shiftId: input.shiftId,
      previousCountedCash,
      correctedCountedCash: input.correctedCountedCash,
      reason: input.reason.trim(),
      correctedByUserId: actor.userId,
    });

    return {
      correctionId: correction.id,
      shiftId: input.shiftId,
      previousCountedCash,
      correctedCountedCash: input.correctedCountedCash,
    };
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit (same convention as the close's).
  notifyCashEvent({
    kind: 'COUNT_CORRECTED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId: result.shiftId,
    correctionId: result.correctionId,
    previousCountedCash: result.previousCountedCash,
    correctedCountedCash: result.correctedCountedCash,
  });

  return result;
}
