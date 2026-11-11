import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockCashShiftForCloseData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { revealCashShiftCloseData } from '@/features/cash-registers/data/close-cash-shift.data';
import { getShiftMoneyLinesData } from '@/features/cash-registers/data/get-shift-money-lines.data';
import type { CashShiftActor, RevealCashShiftCloseInput, RevealCashShiftCloseResult } from '@/features/cash-registers/types/cash-registers.types';
import { computeShiftExpected } from '@/features/cash-registers/utils/compute-shift-expected';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { prisma } from '@/lib/prisma';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Reveal Cash Shift Close Service
 *
 * Spec §4.5 "Revelar" — only for a blind close's own cashier (not the owner,
 * not a supervisor: the dialog shows them the expected from the start and
 * never calls this, Q1; the server still enforces it).
 *
 * Lock order: store KEY SHARE → shift NO KEY UPDATE. If `expectedRevealedAt`
 * is still null, saves `revealedCountedCash`/`expectedRevealedAt` — the first
 * count stays if it is already set ("si ya estaba, no lo pisa").
 */
export async function revealCashShiftCloseService(
  input: RevealCashShiftCloseInput,
  actor: CashShiftActor,
): Promise<RevealCashShiftCloseResult> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const shift = await lockCashShiftForCloseData(tx, input.shiftId);
    if (!shift || shift.storeId !== input.storeId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    if (shift.status !== 'OPEN') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    if (shift.openedByUserId !== actor.userId) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    let revealedCountedCash = shift.revealedCountedCash;
    if (shift.expectedRevealedAt === null) {
      revealedCountedCash = input.countedCash;
      await revealCashShiftCloseData(tx, input.shiftId, input.countedCash);
    }

    const moneyLines = await getShiftMoneyLinesData(input.shiftId, shift.openingCountedCash);
    const expected = computeShiftExpected(moneyLines);
    const difference = round2((revealedCountedCash ?? input.countedCash) - expected.cash);

    return { expectedCash: expected.cash, difference };
  }, STOCK_TRANSACTION_OPTIONS);
}
