import { prisma } from '@/features/core';

export async function countProductsWithoutExpiryTrackingData(storeId: string): Promise<number> {
  return prisma.product.count({
    where: { storeId, tracksExpiry: false, deletedAt: null },
  });
}
