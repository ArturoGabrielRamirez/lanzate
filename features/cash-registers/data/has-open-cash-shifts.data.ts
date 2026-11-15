import { CashShiftStatus } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Whether the store has any `OPEN` shift, read WITHOUT a lock (spec §4.12,
 * "Cerrar tienda" and "Cierre automático"): the caller already holds the
 * store `FOR UPDATE`, where every opening waits (it takes the store `KEY
 * SHARE` first, §4.0), so an opening either committed before this read or
 * will find the store closed.
 */
export async function hasOpenCashShiftsData(tx: PrismaTransactionClient, storeId: string): Promise<boolean> {
  const shift = await tx.cashShift.findFirst({
    where: { storeId, status: CashShiftStatus.OPEN },
    select: { id: true },
  });
  return shift !== null;
}
