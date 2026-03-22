import { notFound } from 'next/navigation';

import { getProductAdminInfoAction } from '@/features/products/actions/get-product-admin-info.action';
import { ProductAdminDetailInfo } from '@/features/products/components/admin-detail/product-admin-detail-info';
import type { ProductAdminInfoFetcherProps } from '@/features/products/types/components';

/**
 * Async server component — fetches product info and renders the info panel.
 * Wrapped in a Suspense boundary by the parent with ProductAdminInfoSkeleton.
 */
export async function ProductAdminInfoFetcher({ productId, subdomain }: ProductAdminInfoFetcherProps) {
  const result = await getProductAdminInfoAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return <ProductAdminDetailInfo product={result.payload} productId={productId} subdomain={subdomain} />;
}
