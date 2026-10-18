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
  const raw = await prisma.saleEvent.findFirst({
    where: { id, storeId },
    include: {
      saleEventProducts: {
        include: {
          product: {
            include: {
              variants: { where: { deletedAt: null }, select: { price: true } },
            },
          },
        },
      },
      bundle: true,
    },
  });

  if (!raw) return null;

  return {
    ...raw,
    saleEventProducts: raw.saleEventProducts.map((sep) => ({
      ...sep,
      product: {
        ...sep.product,
        variants: sep.product.variants.map((v) => ({ price: v.price.toNumber() })),
      },
    })),
  } as unknown as SaleEventWithProducts;
}
