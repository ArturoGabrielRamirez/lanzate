import { type Prisma, type PrismaClient } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

type Decimal = Prisma.Decimal;

/**
 * Get Variant Prices Data
 *
 * Fetches the regular (list) price for multiple variants from database.
 * Discounts come only from sale events (campaigns); the legacy
 * `promotionalPrice` column is intentionally ignored.
 *
 * Security: This is the ONLY source of truth for prices - never trust client input.
 * Must be called within transaction context for consistency.
 *
 * @param variantIds - Array of variant IDs to fetch prices for (duplicates allowed)
 * @param storeId - Only variants of this store are returned
 * @param tx - Prisma transaction client (or regular client for testing)
 * @returns Map of variantId → price (Decimal)
 * @throws Error if any variant is not found in the store
 */
export async function getVariantPricesData(
  variantIds: string[],
  storeId: string,
  tx: PrismaTransactionClient | PrismaClient
): Promise<Map<string, Decimal>> {
  const uniqueIds = [...new Set(variantIds)];
  const variants = await tx.productVariant.findMany({
    where: { id: { in: uniqueIds }, product: { storeId } },
    select: {
      id: true,
      price: true,
    },
  });

  // Verify all variants found
  if (variants.length !== uniqueIds.length) {
    const foundIds = new Set(variants.map((v) => v.id));
    const missingIds = uniqueIds.filter((id) => !foundIds.has(id));
    throw new Error(`Variants not found: ${missingIds.join(', ')}`);
  }

  const pricesMap = new Map<string, Decimal>();
  for (const variant of variants) {
    pricesMap.set(variant.id, variant.price);
  }

  return pricesMap;
}
