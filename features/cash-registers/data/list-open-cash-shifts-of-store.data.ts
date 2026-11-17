import { STILL_OPEN_CASH_SHIFT_WHERE } from '@/features/cash-registers/constants/cash-registers.constants';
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
    // Stage 19 (Horacio's decision 2): an unclosed `CONFLICT` shift is closed too
    where: { storeId, ...STILL_OPEN_CASH_SHIFT_WHERE },
    select: { id: true, openedByUserId: true },
    orderBy: { openedAt: 'asc' },
  });

  return shifts.map((shift) => ({ shiftId: shift.id, cashierUserId: shift.openedByUserId }));
}
