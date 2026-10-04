/**
 * Get Product Admin Detail Service
 *
 * Business logic for fetching the full product detail for the admin view.
 *
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 *
 * @param productId - The ID of the product to fetch
 * @param storeId - The store the product must belong to
 * @returns AdminProductDetail
 * @throws Error if product not found
 */

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminDetailData } from '@/features/products/data/get-product-admin-detail.data';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';

export async function getProductAdminDetailService(
  productId: string,
  storeId: string,
): Promise<AdminProductDetail> {
  const product = await getProductAdminDetailData(productId, storeId);

  if (!product) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return product;
}
