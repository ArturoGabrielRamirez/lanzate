import { CashMovementCategory, CashMovementType, CashShiftCloseKind, CashShiftStatus, type Prisma } from '@prisma/client';

import { CLOSING_WITHDRAWAL_REASON } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashShiftMethodTotalWrite } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Close Cash Shift Data
 *
 * The writes `revealCashShiftCloseService`, `closeCashShiftService` and
 * `autoCloseCashShiftService` need besides the locks of `cash-locks.data.ts`
 * (spec §4.5): revealing, the frozen per-method totals, closing the shift
 * (counted or not), the optional closing-withdrawal movement, and the
 * register's `lastClosedCash`. Every function here takes no lock: the caller
 * already holds what §4.0's order asks for before writing (store KEY SHARE →
 * register NO KEY UPDATE → shift NO KEY UPDATE).
 */

/** The shift's registerId, read without a lock (spec §4.5 "Cerrar sin conteo") — immutable once the shift is created. */
export async function getCashShiftRegisterIdData(tx: Prisma.TransactionClient, shiftId: string): Promise<string | null> {
  const shift = await tx.cashShift.findUnique({ where: { id: shiftId }, select: { registerId: true } });
  return shift?.registerId ?? null;
}

/**
 * The id of this person's open shift at this store, read WITHOUT a lock (spec
 * §4.0 point 6, §4.12 removals): stable because the caller already holds the
 * employee's row `NO KEY UPDATE`, where every opening of that person waits.
 * `autoCloseCashShiftService` then takes register → shift and re-reads the
 * status. `null` when there is none.
 */
export async function getOpenCashShiftIdOfUserData(
  tx: Prisma.TransactionClient,
  storeId: string,
  userId: string,
): Promise<string | null> {
  const shift = await tx.cashShift.findFirst({
    where: { storeId, openedByUserId: userId, status: CashShiftStatus.OPEN },
    select: { id: true },
  });
  return shift?.id ?? null;
}

/**
 * Reveals the shift's first count, only the first time it is called (spec
 * §4.5 "Revelar"): the caller checks `expectedRevealedAt` before calling this
 * — "si ya estaba, no lo pisa" (the first count stays).
 */
export async function revealCashShiftCloseData(tx: Prisma.TransactionClient, shiftId: string, countedCash: number): Promise<void> {
  await tx.cashShift.update({
    where: { id: shiftId },
    data: { revealedCountedCash: countedCash, expectedRevealedAt: new Date() },
  });
}

/** Inserts the close's frozen per-method rows (`buildCashShiftMethodTotals`), written once, in the close transaction. */
export async function createCashShiftMethodTotalsData(
  tx: Prisma.TransactionClient,
  shiftId: string,
  totals: readonly CashShiftMethodTotalWrite[],
): Promise<void> {
  await tx.cashShiftMethodTotal.createMany({
    data: totals.map((total) => ({ shiftId, ...total })),
  });
}

/** Closes a shift with a count (spec §4.5 "Cerrar"): `closeKind = COUNTED`, every closing field filled in. */
export async function closeCashShiftData(
  tx: Prisma.TransactionClient,
  shiftId: string,
  input: {
    closedByUserId: string;
    closingExpectedCash: number;
    closingCountedCash: number;
    closingDifference: number;
    closingDifferenceReason: string | null;
    closingWithdrawal: number;
    leftInRegister: number;
  },
): Promise<void> {
  await tx.cashShift.update({
    where: { id: shiftId },
    data: {
      status: CashShiftStatus.CLOSED,
      closedAt: new Date(),
      closedByUserId: input.closedByUserId,
      closeKind: CashShiftCloseKind.COUNTED,
      closingExpectedCash: input.closingExpectedCash,
      closingCountedCash: input.closingCountedCash,
      closingDifference: input.closingDifference,
      closingDifferenceReason: input.closingDifferenceReason,
      closingWithdrawal: input.closingWithdrawal,
      leftInRegister: input.leftInRegister,
    },
  });
}

/**
 * Closes a shift without a count (spec §4.5 "Cerrar sin conteo", §4.12
 * lifecycle paths): no actor, no withdrawal — `leftInRegister` is the
 * expected itself.
 */
export async function closeCashShiftWithoutCountData(
  tx: Prisma.TransactionClient,
  shiftId: string,
  input: { closeKind: CashShiftCloseKind; closingExpectedCash: number },
): Promise<void> {
  await tx.cashShift.update({
    where: { id: shiftId },
    data: {
      status: CashShiftStatus.CLOSED,
      closedAt: new Date(),
      closedByUserId: null,
      closeKind: input.closeKind,
      closingExpectedCash: input.closingExpectedCash,
      closingCountedCash: null,
      closingDifference: null,
      closingDifferenceReason: null,
      closingWithdrawal: null,
      leftInRegister: input.closingExpectedCash,
    },
  });
}

/** The `EXPENSE / CLOSING_WITHDRAWAL` movement a counted close writes when `withdrawal > 0` (spec §4.5). */
export async function createClosingWithdrawalMovementData(
  tx: Prisma.TransactionClient,
  input: { storeId: string; registerId: string; shiftId: string; amount: number; createdByUserId: string },
): Promise<void> {
  await tx.cashMovement.create({
    data: {
      storeId: input.storeId,
      registerId: input.registerId,
      shiftId: input.shiftId,
      type: CashMovementType.EXPENSE,
      category: CashMovementCategory.CLOSING_WITHDRAWAL,
      amount: input.amount,
      reason: CLOSING_WITHDRAWAL_REASON,
      createdByUserId: input.createdByUserId,
    },
  });
}

/** `CashRegister.lastClosedCash` after a close (counted or not) — what the next opening shows (spec §4.5, §4.3). */
export async function updateRegisterLastClosedCashData(tx: Prisma.TransactionClient, registerId: string, lastClosedCash: number): Promise<void> {
  await tx.cashRegister.update({ where: { id: registerId }, data: { lastClosedCash } });
}
