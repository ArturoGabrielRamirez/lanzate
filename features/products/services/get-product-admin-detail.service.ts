/**
 * Get Product Admin Detail Service
 *
 * Business logic for fetching the full product detail for the admin view.
 * Verifies store ownership via subdomain before fetching the product.
 *
 * @param productId - The ID of the product to fetch
 * @param subdomain - The store subdomain (used for ownership verification)
 * @param userId - The authenticated user's DB ID
 * @returns AdminProductDetail
 * @throws Error if store not found/not owned, or product not found
 */

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminDetailData } from '@/features/products/data/get-product-admin-detail.data';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';
import { getStoreAccessContextData } from '@/features/stores/data';

export async function getProductAdminDetailService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<AdminProductDetail> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const product = await getProductAdminDetailData(productId, accessContext.store.id);

  if (!product) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return product;
}
