import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminInfoData } from '@/features/products/data/get-product-admin-info.data';
import type { AdminProductInfoData } from '@/features/products/data/get-product-admin-info.data';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export async function getProductAdminInfoService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<AdminProductInfoData> {
  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), userId);

  if (!store) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const data = await getProductAdminInfoData(productId, store.id);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
