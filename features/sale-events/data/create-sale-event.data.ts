/**
 * Create Sale Event Data Function
 *
 * Creates a new sale event with optional product/bundle associations
 * based on the chosen scope.
 */

import { prisma } from '@/features/core';
import { SaleEventScope } from '@/features/sale-events/types';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas';

import type { SaleEvent } from '@prisma/client';

export async function createSaleEventData(
  storeId: string,
  input: CreateSaleEventInput,
): Promise<SaleEvent> {
  const { name, discountType, value, scope, status, startAt, endAt, productIds, bundleId } =
    input as CreateSaleEventInput & { status?: string };

  return prisma.saleEvent.create({
    data: {
      name,
      discountType,
      value,
      scope,
      startAt: new Date(startAt),
      endAt: endAt ? new Date(endAt) : null,
      storeId,
      // Set bundleId only for BUNDLE scope
      bundleId: scope === SaleEventScope.BUNDLE ? (bundleId ?? null) : null,
      // Create product associations for SPECIFIC_PRODUCTS scope
      ...(scope === SaleEventScope.SPECIFIC_PRODUCTS && productIds && productIds.length > 0
        ? {
            saleEventProducts: {
              createMany: {
                data: productIds.map((pid) => ({ productId: pid })),
              },
            },
          }
        : {}),
    },
  });
}
