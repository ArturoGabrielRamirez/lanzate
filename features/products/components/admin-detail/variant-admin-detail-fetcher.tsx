import { notFound } from 'next/navigation';

import { getVariantAdminDetailAction } from '@/features/products/actions/get-variant-admin-detail.action';
import { VariantAdminDetailContent } from '@/features/products/components/admin-detail/variant-admin-detail-content';
import type { VariantAdminDetailFetcherProps } from '@/features/products/types/components';

/**
 * Async server component — fetches variant detail and renders the content.
 * Wrapped in a Suspense boundary by the parent page.
 */
export async function VariantAdminDetailFetcher({ variantId, productId, subdomain }: VariantAdminDetailFetcherProps) {
  const result = await getVariantAdminDetailAction(variantId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return (
    <VariantAdminDetailContent
      variant={result.payload}
      productId={productId}
      subdomain={subdomain}
    />
  );
}
