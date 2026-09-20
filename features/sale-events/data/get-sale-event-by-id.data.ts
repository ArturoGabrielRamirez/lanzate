/**
 * Get Sale Event By ID Data Function
 *
 * Fetches a single sale event by ID with full relations for the edit form.
 * Guards with storeId to prevent cross-store access.
 */

import { prisma } from '@/features/core';
import type { SaleEventWithProducts } from '@/features/sale-events/types';

export async function getSaleEventByIdData(
  id: string,
  storeId: string,
): Promise<SaleEventWithProducts | null> {
  return prisma.saleEvent.findFirst({
    where: { id, storeId },
    include: {
      saleEventProducts: {
        include: {
          product: {
            include: {
              variants: { select: { price: true } },
            },
          },
        },
      },
      bundle: true,
    },
  });
}
