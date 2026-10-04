import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminImagesData } from '@/features/products/data/get-product-admin-images.data';

import type { ProductImage } from '@prisma/client';

/**
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 */
export async function getProductAdminImagesService(
  productId: string,
  storeId: string,
): Promise<{ images: ProductImage[]; name: string }> {
  const data = await getProductAdminImagesData(productId, storeId);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
