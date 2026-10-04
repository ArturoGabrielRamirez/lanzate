import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminInfoData } from '@/features/products/data/get-product-admin-info.data';
import type { AdminProductInfoData } from '@/features/products/types/product-detail.types';

/**
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 */
export async function getProductAdminInfoService(
  productId: string,
  storeId: string,
): Promise<AdminProductInfoData> {
  const data = await getProductAdminInfoData(productId, storeId);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
