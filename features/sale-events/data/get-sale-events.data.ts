/**
 * Get Sale Events Data Function
 *
 * Fetches all sale events for a store with optional search and status filters.
 * Includes full product and bundle relations for admin display.
 */

import { prisma } from '@/features/core';
import type { SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventStatus } from '@/features/sale-events/types';

export async function getSaleEventsData(
  storeId: string,
  filters?: { search?: string; status?: SaleEventStatus },
): Promise<SaleEventWithProducts[]> {
  return prisma.saleEvent.findMany({
    where: {
      storeId,
      ...(filters?.search && {
        name: { contains: filters.search, mode: 'insensitive' },
      }),
      ...(filters?.status && { status: filters.status }),
    },
    include: {
      saleEventProducts: {
        include: {
          product: true,
        },
      },
      bundle: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}
