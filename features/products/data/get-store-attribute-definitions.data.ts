import { prisma } from '@/lib/prisma';

import type { StoreAttributeDefinition } from '@prisma/client';

/**
 * Lists a store's canonical attribute vocabulary (e.g. "Color", "Talle"),
 * used to power the attribute-name autocomplete in the create/edit product
 * form so merchants reuse existing names instead of retyping variants of
 * the same concept.
 */
export async function getStoreAttributeDefinitionsData(
  storeId: string
): Promise<Pick<StoreAttributeDefinition, 'id' | 'name' | 'type'>[]> {
  return prisma.storeAttributeDefinition.findMany({
    where: { storeId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, type: true },
  });
}
