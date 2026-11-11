import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashRegisterData, lockCashShiftForCloseData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import {
  closeCashShiftData,
  createCashShiftMethodTotalsData,
  createClosingWithdrawalMovementData,
  updateRegisterLastClosedCashData,
} from '@/features/cash-registers/data/close-cash-shift.data';
import { getShiftMoneyLinesData } from '@/features/cash-registers/data/get-shift-money-lines.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { CashShiftActor, CloseCashShiftInput, CloseCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftMethodTotals } from '@/features/cash-registers/utils/build-cash-shift-method-totals';
import { computeShiftExpected } from '@/features/cash-registers/utils/compute-shift-expected';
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
 */
export async function closeCashShiftService(input: CloseCashShiftInput, actor: CashShiftActor): Promise<CloseCashShiftResult> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    const shift = await lockCashShiftForCloseData(tx, input.shiftId);
    if (!shift || shift.storeId !== input.storeId || shift.registerId !== input.registerId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    }
    if (shift.status !== 'OPEN') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);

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

    await updateRegisterLastClosedCashData(tx, input.registerId, leftInRegister);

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
