import { getProductAdminInfoAction } from '@/features/products/actions/get-product-admin-info.action';
import { ProductAdminDetailSections } from '@/features/products/components/admin-detail/product-admin-detail-sections';
import type { ProductAdminInfoFetcherProps } from '@/features/products/types/components';

/**
 * ProductAdminSectionsFetcher
 *
 * Async server component — fetches product info and renders the expandable
 * detail sections (Attributes, Physical Details, SEO & Web).
 * Placed full-width between the header grid and the variants list.
 */
export async function ProductAdminSectionsFetcher({ productId, subdomain }: ProductAdminInfoFetcherProps) {
  const result = await getProductAdminInfoAction(productId, subdomain);

  if (result.hasError || !result.payload) return null;

  return (
    <ProductAdminDetailSections
      product={result.payload}
      productId={productId}
    />
  );
}
