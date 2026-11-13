import { CashShiftStatus, type Prisma } from '@prisma/client';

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
