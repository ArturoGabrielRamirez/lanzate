import { prisma } from '@/lib/prisma';

/**
 * Count Movements After Reveal Data
 *
 * How many movements of the shift were recorded after the cashier saw the
 * expected cash (blind close) and are still standing (not voided). Read-only,
 * no lock: the alert goes out after the commit.
 */
export async function countMovementsAfterRevealData(storeId: string, shiftId: string): Promise<number> {
  return prisma.cashMovement.count({
    where: { shiftId, storeId, recordedAfterReveal: true, voidedAt: null },
  });
}
