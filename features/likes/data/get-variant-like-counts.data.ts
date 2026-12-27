/**
 * Get Variant Like Counts Data Function
 *
 * Total likes of each of the given variants (variants with none are left out of the result). Counts every
 * like, including those of accounts that were anonymized.
 *
 * @param variantIds - Database IDs of the variants
 */

import { prisma } from '@/features/core';

export async function getVariantLikeCountsData(variantIds: string[]): Promise<Record<string, number>> {
  if (variantIds.length === 0) return {};

  const groups = await prisma.productLike.groupBy({
    by: ['variantId'],
    where: { variantId: { in: variantIds } },
    _count: { _all: true },
  });

  return Object.fromEntries(groups.map((group) => [group.variantId, group._count._all]));
}
