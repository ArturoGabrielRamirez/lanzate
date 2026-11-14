import { CashShiftStatus } from '@prisma/client';

import type { OpenCashShiftOfStore } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * The store's `OPEN` shifts, read outside any transaction and without a lock
 * (spec §4.12, "Cierre automático"; T16): the list the abandoned-store cron
 * closes one by one, each in its own transaction, BEFORE it takes the store
 * `FOR UPDATE`. A shift opened after this read is caught by the re-read
 * inside the store's transaction (`hasOpenCashShiftsData`).
 */
export async function listOpenCashShiftsOfStoreData(storeId: string): Promise<OpenCashShiftOfStore[]> {
  const shifts = await prisma.cashShift.findMany({
    where: { storeId, status: CashShiftStatus.OPEN },
    select: { id: true, openedByUserId: true },
    orderBy: { openedAt: 'asc' },
  });

  return shifts.map((shift) => ({ shiftId: shift.id, cashierUserId: shift.openedByUserId }));
}
