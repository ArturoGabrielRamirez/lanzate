/**
 * Update Sale Event Data Function
 *
 * Updates an existing sale event and handles scope transitions:
 * - SPECIFIC_PRODUCTS: replaces all saleEventProducts via deleteMany + createMany
 * - BUNDLE: sets bundleId, clears saleEventProducts
 * - ALL_STORE: clears both bundleId and saleEventProducts
 *
 * Guards with storeId in where clause to prevent cross-store updates.
 */

import { prisma } from '@/features/core';
import { SaleEventScope } from '@/features/sale-events/types';
import type { EditSaleEventInput } from '@/features/sale-events/schemas';

import type { SaleEvent } from '@prisma/client';

export async function updateSaleEventData(
  id: string,
  storeId: string,
  input: EditSaleEventInput,
): Promise<SaleEvent> {
  const { name, discountType, value, scope, startAt, endAt, productIds, bundleId } = input;

  // For SPECIFIC_PRODUCTS: replace all product associations
  if (scope === SaleEventScope.SPECIFIC_PRODUCTS) {
    await prisma.saleEventProduct.deleteMany({ where: { saleEventId: id } });
    if (productIds && productIds.length > 0) {
      await prisma.saleEventProduct.createMany({
        data: productIds.map((pid) => ({ saleEventId: id, productId: pid })),
      });
    }
  } else {
    // For ALL_STORE or BUNDLE: clear product associations
    await prisma.saleEventProduct.deleteMany({ where: { saleEventId: id } });
  }

  return prisma.saleEvent.update({
    where: { id, storeId },
    data: {
      name,
      discountType,
      value,
      scope,
      startAt: new Date(startAt),
      endAt: endAt ? new Date(endAt) : null,
      bundleId: scope === SaleEventScope.BUNDLE ? (bundleId ?? null) : null,
    },
  });
}
