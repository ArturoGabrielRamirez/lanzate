import type { CashShiftLockTargets, OfflineCashShiftRef } from '@/features/cash-registers/types/cash-registers.types';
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

/**
 * The shift a queued close or movement refers to (stage 19, spec §4.16), by
 * its id or, for a shift the device opened without connection, by its
 * `clientReferenceId` at this store — with the same lock targets, read
 * without a lock (all of them are set at the insert and never change).
 * `null` = the shift was never recorded (the opening did not apply, or it
 * is still in the queue).
 */
export async function getOfflineCashShiftLockTargetsData(
  storeId: string,
  ref: OfflineCashShiftRef,
): Promise<(CashShiftLockTargets & { shiftId: string }) | null> {
  const select = { id: true, storeId: true, branchId: true, registerId: true } as const;
  const shift = ref.shiftId
    ? await prisma.cashShift.findUnique({ where: { id: ref.shiftId }, select })
    : ref.clientReferenceId
      ? await prisma.cashShift.findUnique({
          where: { storeId_clientReferenceId: { storeId, clientReferenceId: ref.clientReferenceId } },
          select,
        })
      : null;
  if (!shift || shift.storeId !== storeId) return null;
  return { shiftId: shift.id, storeId: shift.storeId, branchId: shift.branchId, registerId: shift.registerId };
}
