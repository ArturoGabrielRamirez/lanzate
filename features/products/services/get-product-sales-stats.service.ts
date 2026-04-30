import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductSalesStatsData } from '@/features/products/data/get-product-sales-stats.data';
import type { ProductSalesStats } from '@/features/products/types/product-sales.types';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export async function getProductSalesStatsService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<ProductSalesStats> {
  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), userId);

  if (!store) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  return getProductSalesStatsData(productId, store.id);
}
