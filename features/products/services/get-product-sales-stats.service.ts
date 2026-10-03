import { getProductSalesStatsData } from '@/features/products/data/get-product-sales-stats.data';
import type { ProductSalesStats } from '@/features/products/types/product-sales.types';

/**
 * Store access (owner or employee with can_view_reports) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 */
export async function getProductSalesStatsService(
  productId: string,
  storeId: string,
): Promise<ProductSalesStats> {
  return getProductSalesStatsData(productId, storeId);
}
