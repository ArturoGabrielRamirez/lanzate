/**
 * Validate Sale Event Targets Service
 *
 * Checks the products and variants a campaign targets before saving (point 10):
 * - ALL_STORE targets nothing — both lists come back empty;
 * - every product and every variant must belong to the store, and variants
 *   must not be archived (INVALID_TARGETS);
 * - a product can't be targeted whole and by picked variants at once
 *   (TARGET_CONFLICT).
 *
 * Returns the de-duplicated lists to save. Throws before anything is written.
 */

import { prisma } from '@/features/core';
import { SALE_EVENT_ERROR_MESSAGES } from '@/features/sale-events/constants/messages';
import { SaleEventScope } from '@/features/sale-events/types';
import type { SaleEventTargetsInput } from '@/features/sale-events/types';

export async function validateSaleEventTargetsService(
  storeId: string,
  { scope, productIds, variantIds }: SaleEventTargetsInput,
): Promise<{ productIds: string[]; variantIds: string[] }> {
  if (scope !== SaleEventScope.SPECIFIC_PRODUCTS) return { productIds: [], variantIds: [] };

  const uniqueProductIds = [...new Set(productIds ?? [])];
  const uniqueVariantIds = [...new Set(variantIds ?? [])];

  const [products, variants] = await Promise.all([
    uniqueProductIds.length > 0
      ? prisma.product.findMany({ where: { id: { in: uniqueProductIds }, storeId, deletedAt: null }, select: { id: true } })
      : Promise.resolve([]),
    uniqueVariantIds.length > 0
      ? prisma.productVariant.findMany({
          where: { id: { in: uniqueVariantIds }, deletedAt: null, product: { storeId } },
          select: { id: true, productId: true },
        })
      : Promise.resolve([]),
  ]);

  if (products.length !== uniqueProductIds.length || variants.length !== uniqueVariantIds.length) {
    throw new Error(SALE_EVENT_ERROR_MESSAGES.INVALID_TARGETS);
  }

  const wholeProducts = new Set(uniqueProductIds);
  if (variants.some((variant) => wholeProducts.has(variant.productId))) {
    throw new Error(SALE_EVENT_ERROR_MESSAGES.TARGET_CONFLICT);
  }

  return { productIds: uniqueProductIds, variantIds: uniqueVariantIds };
}
