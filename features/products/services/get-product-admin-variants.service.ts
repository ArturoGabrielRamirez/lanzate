import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminVariantsData } from '@/features/products/data/get-product-admin-variants.data';
import type { AdminProductVariant } from '@/features/products/types/product-detail.types';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export async function getProductAdminVariantsService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<{ variants: AdminProductVariant[]; storeId: string }> {
  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), userId);

  if (!store) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const variants = await getProductAdminVariantsData(productId, store.id);

  if (!variants) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return { variants, storeId: store.id };
}
