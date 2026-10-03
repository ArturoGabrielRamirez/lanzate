import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getProductSalesStatsData } from '@/features/products/data/get-product-sales-stats.data';
import type { ProductSalesStats } from '@/features/products/types/product-sales.types';
import { getStoreAccessContextData } from '@/features/stores/data';

export async function getProductSalesStatsService(
  productId: string,
  subdomain: string,
  userId: string,
): Promise<ProductSalesStats> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  return getProductSalesStatsData(productId, accessContext.store.id);
}
