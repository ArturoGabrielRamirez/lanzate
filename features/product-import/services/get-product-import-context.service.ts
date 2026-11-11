import { AccountType } from '@prisma/client';

import { getProductImportContextData } from '@/features/product-import/data/get-product-import-context.data';
import type { ProductImportContext } from '@/features/product-import/types/product-import.types';
import { getProductsPerStoreLimit } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

/**
 * What the import preview checks the file against: the store's SKUs, slugs and names, and how many more
 * products the owner's plan allows.
 *
 * @param ownerId - The store OWNER's id (the plan is the owner's, never an employee's)
 */
export async function getProductImportContextService(storeId: string, ownerId: string): Promise<ProductImportContext> {
  const [subscription, data] = await Promise.all([getUserSubscriptionData(ownerId), getProductImportContextData(storeId)]);
  const limit = getProductsPerStoreLimit(subscription?.accountType ?? AccountType.FREE);

  return {
    limit,
    current: data.productCount,
    remaining: Math.max(0, limit - data.productCount),
    existingSkus: data.skus,
    existingSlugs: data.slugs,
    existingNames: data.names,
  };
}
