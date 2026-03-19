
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductAdminImagesData } from '@/features/products/data/get-product-admin-images.data';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

import type { ProductImage } from '@prisma/client';

export async function getProductAdminImagesService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<{ images: ProductImage[]; name: string }> {
  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), userId);

  if (!store) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  const data = await getProductAdminImagesData(productId, store.id);

  if (!data) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  return data;
}
