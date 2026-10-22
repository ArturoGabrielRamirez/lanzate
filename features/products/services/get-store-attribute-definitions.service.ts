import { getStoreAttributeDefinitionsData } from '@/features/products/data/get-store-attribute-definitions.data';

import type { StoreAttributeDefinition } from '@prisma/client';

export async function getStoreAttributeDefinitionsService(
  storeId: string
): Promise<Pick<StoreAttributeDefinition, 'id' | 'name' | 'type'>[]> {
  return getStoreAttributeDefinitionsData(storeId);
}
