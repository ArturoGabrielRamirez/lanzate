import { prisma } from '@/lib/prisma';

/**
 * Is Own Cash Shift Closed By Reference Data
 *
 * Stage 19 correction (review 2, finding 1): whether the shift this user
 * opened at this store without connection (by its `clientReferenceId`) is
 * already closed — by a supervisor from the cash-registers screen, the
 * automatic close, or its own close. The POS asks it on every load with
 * connection while it keeps a device-local shift, and drops that shift when
 * it is. A reference the server does not know yet (the opening has not
 * arrived) or of someone else answers false. Read-only, no lock.
 */
export async function isOwnCashShiftClosedByReferenceData(
  storeId: string,
  userId: string,
  clientReferenceId: string,
): Promise<boolean> {
  const shift = await prisma.cashShift.findUnique({
    where: { storeId_clientReferenceId: { storeId, clientReferenceId } },
    select: { openedByUserId: true, closedAt: true },
  });
  return !!shift && shift.openedByUserId === userId && shift.closedAt !== null;
}
