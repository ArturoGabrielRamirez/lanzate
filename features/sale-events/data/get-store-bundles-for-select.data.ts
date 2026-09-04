/**
 * Get Store Bundles For Select Data Function
 *
 * Returns a minimal list of active bundles (id, name) for the bundle
 * select input in the sale event form.
 */

import { prisma } from '@/features/core';
import type { BundleSelectItem } from '@/features/sale-events/types';

export async function getStoreBundlesForSelectData(
  storeId: string,
): Promise<BundleSelectItem[]> {
  return prisma.productBundle.findMany({
    where: { storeId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}
