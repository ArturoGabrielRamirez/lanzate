/**
 * Create Sale Event Data Function
 *
 * Creates a new sale event with its targets in a single write. For
 * SPECIFIC_PRODUCTS, productIds are whole products and variantIds picked
 * variants (point 10) — validated beforehand by validateSaleEventTargetsService.
 */

import { prisma } from '@/features/core';
import { endOfDayInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

import type { SaleEvent } from '@prisma/client';

export async function createSaleEventData(
  storeId: string,
  input: CreateSaleEventInput,
): Promise<SaleEvent> {
  const { name, discountType, value, scope, startAt, endAt, productIds, variantIds } = input;
  // Only percentages chain (D1) — a fixed price is never combinable
  const combinable = discountType === SaleEventDiscountType.PERCENTAGE && input.combinable === true;
  const isSpecific = scope === SaleEventScope.SPECIFIC_PRODUCTS;
  const products = isSpecific ? productIds ?? [] : [];
  const variants = isSpecific ? variantIds ?? [] : [];

  return prisma.saleEvent.create({
    data: {
      name,
      discountType,
      value,
      combinable,
      scope,
      startAt: startOfDayInTimeZone(startAt),
      endAt: endAt ? endOfDayInTimeZone(endAt) : null,
      storeId,
      bundleId: null,
      ...(products.length > 0
        ? { saleEventProducts: { createMany: { data: products.map((productId) => ({ productId })) } } }
        : {}),
      ...(variants.length > 0
        ? { saleEventVariants: { createMany: { data: variants.map((variantId) => ({ variantId })) } } }
        : {}),
    },
  });
}
