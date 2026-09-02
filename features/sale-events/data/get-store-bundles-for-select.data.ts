/**
 * Get Store Bundles For Select Data Function
 *
 * Returns a minimal list of active bundles (id, name) for the bundle
 * select input in the sale event form.
 */

import { prisma } from '@/features/core';

export interface BundleSelectItem {
  id: string;
  name: string;
}

export async function getStoreBundlesForSelectData(
  storeId: string,
): Promise<BundleSelectItem[]> {
  return prisma.productBundle.findMany({
    where: { storeId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}
