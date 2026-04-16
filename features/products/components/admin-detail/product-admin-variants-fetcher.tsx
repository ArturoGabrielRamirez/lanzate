import { notFound } from 'next/navigation';

import { getProductAdminVariantsAction } from '@/features/products/actions/get-product-admin-variants.action';
import { ProductAdminVariantsList } from '@/features/products/components/admin-detail/product-admin-variants-list';
import type { ProductAdminVariantsFetcherProps } from '@/features/products/types/components';

/**
 * Async server component — fetches product variants and renders the variants list.
 * Wrapped in a Suspense boundary by the parent with ProductAdminVariantsSkeleton.
 */
export async function ProductAdminVariantsFetcher({ productId, subdomain, excludeVariantId }: ProductAdminVariantsFetcherProps) {
  const result = await getProductAdminVariantsAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return (
    <ProductAdminVariantsList
      variants={result.payload.variants}
      storeId={result.payload.storeId}
      productId={productId}
      subdomain={subdomain}
      excludeVariantId={excludeVariantId}
    />
  );
}
