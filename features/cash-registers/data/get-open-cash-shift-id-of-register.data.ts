import { CashShiftStatus, type Prisma } from '@prisma/client';

/**
 * The id of this register's open shift, read WITHOUT a lock (spec §4.8, §4.0):
 * `status = 'OPEN'` ONLY. It never uses `STILL_OPEN_CASH_SHIFT_WHERE`: an
 * unclosed `CONFLICT` shift (stage 19) does not occupy the register (4.16) and
 * can live next to an `OPEN` one of the same register; picking it would put the
 * contribution or the supplier payment in someone else's shift. It is the same
 * rule `listOpenableRegistersData` uses (`IN_USE` = an `OPEN` shift).
 *
 * Stable enough without a lock: every opening and every close of the register
 * waits on the register's own row, and the caller re-validates the shift under
 * its `SHARE` lock. `null` when there is none.
 */
export async function getOpenCashShiftIdOfRegisterData(tx: Prisma.TransactionClient, registerId: string): Promise<string | null> {
  const shift = await tx.cashShift.findFirst({
    where: { registerId, status: CashShiftStatus.OPEN },
    select: { id: true },
  });
  return shift?.id ?? null;
}
