/**
 * Resolve Effective Price Service
 *
 * Single-variant shortcut over resolveEffectivePricesBatch (the only resolver).
 *
 * Returns null when no campaign applies — variant not found in the store,
 * Product.allowPromotions = false, or no running campaign beats the list price.
 */

import { prisma } from '@/features/core';
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service';
import type { EffectivePriceResult, ResolveEffectivePricesOptions } from '@/features/sale-events/types';

export async function resolveEffectivePrice(
  variantId: string,
  storeId: string,
  options: ResolveEffectivePricesOptions = {},
): Promise<EffectivePriceResult | null> {
  const client = options.tx ?? prisma;

  const variant = await client.productVariant.findFirst({
    where: { id: variantId, product: { storeId } },
    select: { productId: true },
  });
  if (!variant) return null;

  const resolved = await resolveEffectivePricesBatch(
    [{ variantId, productId: variant.productId }],
    storeId,
    options,
  );
  const price = resolved.get(variantId);

  if (!price?.saleEventId || !price.eventName) return null;

  return {
    effectivePrice: price.effectivePrice,
    eventName: price.eventName,
    saleEventId: price.saleEventId,
  };
}
