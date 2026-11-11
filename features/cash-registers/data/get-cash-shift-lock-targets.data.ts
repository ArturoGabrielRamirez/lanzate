import type { CashShiftLockTargets } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Shift Lock Targets Data
 *
 * A shift's store, branch and register ids, read without a lock (spec §4.5,
 * §4.7): these columns are set once at opening and never updated, so this is
 * safe to read before any transaction opens. The reveal, close and movement
 * actions use it to run `requireStoreAccessForAction` with the right store
 * and to know what their service needs to lock, in order (store → register →
 * shift).
 */
export async function getCashShiftLockTargetsData(shiftId: string): Promise<CashShiftLockTargets | null> {
  return prisma.cashShift.findUnique({
    where: { id: shiftId },
    select: { storeId: true, branchId: true, registerId: true },
  });
}
