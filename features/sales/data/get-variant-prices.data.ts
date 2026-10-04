import { type Prisma, type PrismaClient } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

type Decimal = Prisma.Decimal;

/**
 * Get Variant Prices Data
 *
 * Fetches current prices for multiple variants from database.
 * Uses promotional price if available, otherwise regular price.
 *
 * Security: This is the ONLY source of truth for prices - never trust client input.
 * Must be called within transaction context for consistency.
 *
 * @param variantIds - Array of variant IDs to fetch prices for
 * @param tx - Prisma transaction client (or regular client for testing)
 * @returns Map of variantId → price (Decimal)
 * @throws Error if any variant not found
 */
export async function getVariantPricesData(
  variantIds: string[],
  tx: PrismaTransactionClient | PrismaClient
): Promise<Map<string, Decimal>> {
  const variants = await tx.productVariant.findMany({
    where: { id: { in: variantIds } },
    select: {
      id: true,
      price: true,
      promotionalPrice: true,
    },
  });

  // Verify all variants found
  if (variants.length !== variantIds.length) {
    const foundIds = new Set(variants.map((v) => v.id));
    const missingIds = variantIds.filter((id) => !foundIds.has(id));
    throw new Error(`Variants not found: ${missingIds.join(', ')}`);
  }

  // Build price map (promotional price takes precedence)
  const pricesMap = new Map<string, Decimal>();
  for (const variant of variants) {
    const effectivePrice = variant.promotionalPrice ?? variant.price;
    pricesMap.set(variant.id, effectivePrice);
  }

  return pricesMap;
}
