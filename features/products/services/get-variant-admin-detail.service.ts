import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getVariantAdminDetailData } from '@/features/products/data/get-variant-admin-detail.data';
import type { AdminVariantDetail } from '@/features/products/types/product-detail.types';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export async function getVariantAdminDetailService(
  variantId: string,
  subdomain: string,
  userId: string,
): Promise<AdminVariantDetail> {
  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), userId);

  if (!store) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const data = await getVariantAdminDetailData(variantId, store.id);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
