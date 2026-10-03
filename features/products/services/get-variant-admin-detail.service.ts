import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getVariantAdminDetailData } from '@/features/products/data/get-variant-admin-detail.data';
import type { AdminVariantDetail } from '@/features/products/types/product-detail.types';
import { getStoreAccessContextData } from '@/features/stores/data';

export async function getVariantAdminDetailService(
  variantId: string,
  subdomain: string,
  userId: string,
): Promise<AdminVariantDetail> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const data = await getVariantAdminDetailData(variantId, accessContext.store.id);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
