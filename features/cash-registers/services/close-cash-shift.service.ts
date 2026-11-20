import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import {
  closeCashShiftData,
  createCashShiftMethodTotalsData,
  createClosingWithdrawalMovementData,
  getCashShiftCloseInfoData,
  lockCashShiftToCloseData,
  updateRegisterLastClosedCashData,
} from '@/features/cash-registers/data/close-cash-shift.data';
import { getShiftMoneyLinesData } from '@/features/cash-registers/data/get-shift-money-lines.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type {
  CashShiftActor,
  CloseCashShiftInput,
  CloseCashShiftResult,
  CloseOfflineCashShiftInput,
  OfflineCashShiftOperationResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftMethodTotals } from '@/features/cash-registers/utils/build-cash-shift-method-totals';
import { computeShiftExpected } from '@/features/cash-registers/utils/compute-shift-expected';
import { getCashShiftCloseOutcome } from '@/features/cash-registers/utils/get-cash-shift-close-outcome';
import { isCashShiftStillOpen } from '@/features/cash-registers/utils/is-cash-shift-still-open';
import { requiresCloseReason } from '@/features/cash-registers/utils/requires-close-reason';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Close Cash Shift Service
 *
 * Spec §4.5 "Cerrar". Lock order: store KEY SHARE → register NO KEY UPDATE →
 * shift NO KEY UPDATE (waits for the shift's in-flight sales, collections and
 * movements, which hold it SHARE — ones that arrive after this see it
 * CLOSED) → the frozen per-method totals → the shift's closing fields → the
 * closing-withdrawal movement, if any → the register's `lastClosedCash`.
 *
 * Permission: whoever opened the shift, the owner, or a supervisor (§9) —
 * checked here, not at the action, since it depends on the shift's own
 * `openedByUserId`.
 *
 * Stage 19 (Horacio's decision (a)): an unclosed `CONFLICT` shift ("choque
 * sin conexión") can be closed here too — a supervisor does it from the
 * cash-registers screen when its own close never arrived. It keeps its
 * status and does not set the register's `lastClosedCash`
 * (`getCashShiftCloseOutcome`).
 */
export async function closeCashShiftService(input: CloseCashShiftInput, actor: CashShiftActor): Promise<CloseCashShiftResult> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    const shift = await lockCashShiftToCloseData(tx, input.shiftId);
    if (!shift || shift.storeId !== input.storeId || shift.registerId !== input.registerId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    }
    if (!isCashShiftStillOpen(shift)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    const outcome = getCashShiftCloseOutcome(shift);

    const isOpener = shift.openedByUserId === actor.userId;
    if (!isOpener && !actor.isOwner && !actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    const settings = await getStoreCashSettingsData(tx, input.storeId);

    // Blind close, and it is the opener themselves closing: they must have
    // counted once already (Q1 — the owner/a supervisor always sees the
    // expected from the start, so this never applies to them even in their
    // own shift; S2 — someone else closing a cashier's shift sees it too).
    const blindAndNotRevealed = settings.blindClose && isOpener && !actor.isOwner && !actor.isSupervisor && shift.expectedRevealedAt === null;
    if (blindAndNotRevealed) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REVEAL_REQUIRED);

    const moneyLines = await getShiftMoneyLinesData(input.shiftId, shift.openingCountedCash);
    const expected = computeShiftExpected(moneyLines);

    const difference = round2(input.countedCash - expected.cash);
    if (requiresCloseReason(difference, settings.closeTolerance) && !input.differenceReason?.trim()) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED);
    }

    if (input.withdrawal > input.countedCash) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT);

    const leftInRegister = round2(input.countedCash - input.withdrawal);

    const declaredByKey = new Map<string, number>();
    for (const entry of input.declared ?? []) {
      declaredByKey.set(`${entry.method}:${entry.customKey ?? ''}`, entry.amount);
    }

    const totals = buildCashShiftMethodTotals(moneyLines, expected, input.countedCash, declaredByKey);
    await createCashShiftMethodTotalsData(tx, input.shiftId, totals);

    await closeCashShiftData(tx, input.shiftId, {
      closedByUserId: actor.userId,
      closingExpectedCash: expected.cash,
      closingCountedCash: input.countedCash,
      closingDifference: difference,
      closingDifferenceReason: input.differenceReason?.trim() || null,
      closingWithdrawal: input.withdrawal,
      leftInRegister,
      status: outcome.status,
    });

    if (input.withdrawal > 0) {
      await createClosingWithdrawalMovementData(tx, {
        storeId: input.storeId,
        registerId: input.registerId,
        shiftId: input.shiftId,
        amount: input.withdrawal,
        createdByUserId: actor.userId,
      });
    }

    if (outcome.setsRegisterLastClosedCash) await updateRegisterLastClosedCashData(tx, input.registerId, leftInRegister);

    return {
      shiftId: input.shiftId,
      closingExpectedCash: expected.cash,
      closingCountedCash: input.countedCash,
      closingDifference: difference,
      closingWithdrawal: input.withdrawal,
      leftInRegister,
    };
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit (same convention as openCashShiftService's).
  notifyCashEvent({
    kind: 'SHIFT_CLOSED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId: input.shiftId,
    difference: result.closingDifference,
  });

  return result;
}

/**
 * Close Offline Cash Shift Service
 *
 * Spec §4.16 (stage 19): a close the POS made without connection, uploaded
 * from the queue after the shift's own sales and movements. Same lock order
 * as the online close (§4.0, "Cerrar"): store KEY SHARE → register NO KEY
 * UPDATE → shift NO KEY UPDATE → totals → shift → closing withdrawal →
 * register.
 *
 * Differences with the online close:
 * - Already closed (a retry after a lost answer, or a supervisor closed it
 *   meanwhile): nothing is written and it answers `applied` — the queue drops
 *   it. The cashier's count is not applied over someone else's close; when
 *   someone else closed it (`closedByUserId` is not this cashier: a
 *   supervisor, or the automatic close), it answers `closedElsewhere` and
 *   the POS tells the cashier which count was not recorded.
 * - No reveal and no reason: the device could not show the expected cash.
 *   The difference is computed here and, past the tolerance, the owner gets
 *   `CLOSE_DIFFERENCE` as with any close.
 * - `closedAt` is the device time, never later than now nor earlier than the
 *   opening (a device with its clock behind closing a shift opened online).
 * - A `CONFLICT` shift ("choque sin conexión", P2 (a)) closes too and keeps
 *   its status (`getCashShiftCloseOutcome`).
 */
export async function closeOfflineCashShiftService(
  input: CloseOfflineCashShiftInput,
  actor: CashShiftActor,
): Promise<OfflineCashShiftOperationResult> {
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    const shift = await lockCashShiftToCloseData(tx, input.shiftId);
    if (!shift || shift.storeId !== input.storeId || shift.registerId !== input.registerId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    }

    const isConflict = shift.status === 'CONFLICT';
    const info = await getCashShiftCloseInfoData(tx, input.shiftId);
    if (!isCashShiftStillOpen(shift)) {
      const closedElsewhere = info?.closedByUserId !== actor.userId;
      return { result: { applied: true, shiftId: shift.id, conflict: isConflict, closedElsewhere }, difference: null };
    }
    const closeOutcome = getCashShiftCloseOutcome(shift);

    const isOpener = shift.openedByUserId === actor.userId;
    if (!isOpener && !actor.isOwner && !actor.isSupervisor) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    if (input.withdrawal > input.countedCash) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT);

    const moneyLines = await getShiftMoneyLinesData(input.shiftId, shift.openingCountedCash);
    const expected = computeShiftExpected(moneyLines);
    const difference = round2(input.countedCash - expected.cash);
    const leftInRegister = round2(input.countedCash - input.withdrawal);

    const declaredByKey = new Map<string, number>();
    for (const entry of input.declared ?? []) {
      declaredByKey.set(`${entry.method}:${entry.customKey ?? ''}`, entry.amount);
    }

    const totals = buildCashShiftMethodTotals(moneyLines, expected, input.countedCash, declaredByKey);
    await createCashShiftMethodTotalsData(tx, input.shiftId, totals);

    // The device time, never later than now nor earlier than the opening
    const now = new Date();
    const openedAt = info?.openedAt ?? input.closedAt;
    const closedAt = new Date(Math.max(Math.min(input.closedAt.getTime(), now.getTime()), openedAt.getTime()));
    await closeCashShiftData(tx, input.shiftId, {
      closedByUserId: actor.userId,
      closingExpectedCash: expected.cash,
      closingCountedCash: input.countedCash,
      closingDifference: difference,
      closingDifferenceReason: input.differenceReason?.trim() || null,
      closingWithdrawal: input.withdrawal,
      leftInRegister,
      status: closeOutcome.status,
      closedAt,
    });

    if (input.withdrawal > 0) {
      await createClosingWithdrawalMovementData(tx, {
        storeId: input.storeId,
        registerId: input.registerId,
        shiftId: input.shiftId,
        amount: input.withdrawal,
        createdByUserId: actor.userId,
      });
    }

    if (closeOutcome.setsRegisterLastClosedCash) await updateRegisterLastClosedCashData(tx, input.registerId, leftInRegister);

    return { result: { applied: true, shiftId: shift.id, conflict: isConflict }, difference };
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit, only for a close this call recorded
  if (outcome.difference !== null) {
    notifyCashEvent({
      kind: 'SHIFT_CLOSED',
      storeId: input.storeId,
      actorUserId: actor.userId,
      shiftId: input.shiftId,
      difference: outcome.difference,
    });
  }

  return outcome.result;
}
