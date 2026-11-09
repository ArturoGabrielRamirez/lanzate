import { prisma } from '@/features/core';
import type { UntrackedProductRow } from '@/features/product-expiry/types';

export async function getProductsWithoutExpiryTrackingData(
  storeId: string,
  search?: string,
): Promise<UntrackedProductRow[]> {
  return prisma.product.findMany({
    where: {
      storeId,
      tracksExpiry: false,
      deletedAt: null,
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    },
    select: { id: true, name: true, status: true },
    orderBy: { name: 'asc' },
    take: 100,
  });
}
