import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminVariantsData } from '@/features/products/data/get-product-admin-variants.data';
import type { AdminProductVariant } from '@/features/products/types/product-detail.types';

/**
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 */
export async function getProductAdminVariantsService(
  productId: string,
  storeId: string,
): Promise<{ variants: AdminProductVariant[]; storeId: string }> {
  const variants = await getProductAdminVariantsData(productId, storeId);

  if (!variants) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return { variants, storeId };
}
