import { getProductFacetsData } from '@/features/products/data/get-product-facets.data';
import type { GetProductFacetsParams, ProductFacetGroup } from '@/features/products/types/facet.types';

export async function getProductFacetsService(
  params: GetProductFacetsParams
): Promise<ProductFacetGroup[]> {
  return getProductFacetsData(params);
}
