import { prisma } from '@/features/core';

/** How many products of a store do not track expiry, optionally only the ones whose name matches `search`. */
export async function countProductsWithoutExpiryTrackingData(storeId: string, search?: string): Promise<number> {
  return prisma.product.count({
    where: {
      storeId,
      tracksExpiry: false,
      deletedAt: null,
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    },
  });
}
