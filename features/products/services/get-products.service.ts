import { getProductsData } from '@/features/products/data/get-products.data';
import type { GetProductsFilters, PaginatedProducts } from '@/features/products/types/product.types';

export async function getProductsService(
  filters: GetProductsFilters
): Promise<PaginatedProducts> {
  return getProductsData(filters);
}
