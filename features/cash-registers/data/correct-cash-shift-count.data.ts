import type { Prisma } from '@prisma/client';

/**
 * Correct Cash Shift Count Data
 *
 * The reads and the write `correctCashShiftCountService` needs besides the
 * locks of `cash-locks.data.ts` (spec §4.6). No function here takes a lock:
 * the caller already holds store KEY SHARE → shift NO KEY UPDATE, so the
 * count in force read here can't change before the insert (two corrections of
 * the same shift wait for each other on the shift).
 */

/**
 * The count in force of a closed shift: the latest correction's, or the
 * close's own `closingCountedCash` when it was never corrected (null: closed
 * without a count and never corrected).
 */
export async function getCurrentCountedCashData(tx: Prisma.TransactionClient, shiftId: string): Promise<number | null> {
  // One after the other: an interactive transaction runs on one connection anyway
  const latest = await tx.cashShiftCountCorrection.findFirst({
    where: { shiftId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { correctedCountedCash: true },
  });
  if (latest) return latest.correctedCountedCash.toNumber();
  const shift = await tx.cashShift.findUnique({ where: { id: shiftId }, select: { closingCountedCash: true } });
  return shift?.closingCountedCash != null ? shift.closingCountedCash.toNumber() : null;
}

/**
 * Inserts the correction (spec §3.2 `CashShiftCountCorrection`). The shift
 * itself and the register's `lastClosedCash` are never touched (§4.6): what
 * was left in the register was already counted by the next shift.
 */
export async function createCashShiftCountCorrectionData(
  tx: Prisma.TransactionClient,
  input: { shiftId: string; previousCountedCash: number | null; correctedCountedCash: number; reason: string; correctedByUserId: string },
): Promise<{ id: string }> {
  return tx.cashShiftCountCorrection.create({
    data: {
      shiftId: input.shiftId,
      previousCountedCash: input.previousCountedCash,
      correctedCountedCash: input.correctedCountedCash,
      reason: input.reason,
      correctedByUserId: input.correctedByUserId,
    },
    select: { id: true },
  });
}
