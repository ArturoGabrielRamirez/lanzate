/**
 * Update Sale Event Data Function
 *
 * Updates an existing sale event and replaces its targets, all in one
 * transaction:
 * - checks first that the campaign belongs to the store — otherwise throws
 *   NOT_FOUND without touching anything (another store's campaign keeps its targets);
 * - SPECIFIC_PRODUCTS: replaces whole products and picked variants (point 10);
 * - ALL_STORE: clears both lists.
 *
 * Targets are validated beforehand by validateSaleEventTargetsService.
 */

import { prisma } from '@/features/core';
import { endOfDayInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone';
import { SALE_EVENT_ERROR_MESSAGES } from '@/features/sale-events/constants/messages';
import type { EditSaleEventInput } from '@/features/sale-events/schemas';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

import type { SaleEvent } from '@prisma/client';

export async function updateSaleEventData(
  id: string,
  storeId: string,
  input: EditSaleEventInput,
): Promise<SaleEvent> {
  const { name, discountType, value, scope, startAt, endAt, productIds, variantIds } = input;
  // Only percentages chain (D1) — a fixed price is never combinable
  const combinable = discountType === SaleEventDiscountType.PERCENTAGE && input.combinable === true;
  const isSpecific = scope === SaleEventScope.SPECIFIC_PRODUCTS;
  const products = isSpecific ? productIds ?? [] : [];
  const variants = isSpecific ? variantIds ?? [] : [];

  return prisma.$transaction(async (tx) => {
    const existing = await tx.saleEvent.findFirst({ where: { id, storeId }, select: { id: true } });
    if (!existing) throw new Error(SALE_EVENT_ERROR_MESSAGES.NOT_FOUND);

    await tx.saleEventProduct.deleteMany({ where: { saleEventId: id } });
    await tx.saleEventVariant.deleteMany({ where: { saleEventId: id } });

    if (products.length > 0) {
      await tx.saleEventProduct.createMany({
        data: products.map((productId) => ({ saleEventId: id, productId })),
      });
    }
    if (variants.length > 0) {
      await tx.saleEventVariant.createMany({
        data: variants.map((variantId) => ({ saleEventId: id, variantId })),
      });
    }

    return tx.saleEvent.update({
      where: { id },
      data: {
        name,
        discountType,
        value,
        combinable,
        scope,
        startAt: startOfDayInTimeZone(startAt),
        endAt: endAt ? endOfDayInTimeZone(endAt) : null,
        bundleId: null,
      },
    });
  });
}
