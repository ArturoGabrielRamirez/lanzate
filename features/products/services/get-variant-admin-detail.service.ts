import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getVariantAdminDetailData } from '@/features/products/data/get-variant-admin-detail.data';
import type { AdminVariantDetail } from '@/features/products/types/product-detail.types';

/**
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 */
export async function getVariantAdminDetailService(
  variantId: string,
  storeId: string,
): Promise<AdminVariantDetail> {
  const data = await getVariantAdminDetailData(variantId, storeId);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
