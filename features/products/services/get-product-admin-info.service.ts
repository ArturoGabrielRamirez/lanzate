import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminInfoData } from '@/features/products/data/get-product-admin-info.data';
import type { AdminProductInfoData } from '@/features/products/types/product-detail.types';
import { getStoreAccessContextData } from '@/features/stores/data';

export async function getProductAdminInfoService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<AdminProductInfoData> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const data = await getProductAdminInfoData(productId, accessContext.store.id);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
