import { prisma } from '@/features/core';

/** How many reports of the store are waiting for approval. */
export async function countPendingBatchAdjustmentsData(storeId: string): Promise<number> {
  return prisma.batchAdjustment.count({
    where: { status: 'PENDING', batch: { storeId } },
  });
}
