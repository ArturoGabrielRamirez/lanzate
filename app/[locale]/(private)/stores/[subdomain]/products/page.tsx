import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { ProductListFetcher } from '@/features/products/components/product-list-fetcher';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';
import type { ProductListPageProps } from '@/features/products/types';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

/**
 * Product List Page
 *
 * Server component that displays the product listing dashboard for a store.
 * Now uses a nested server component (ProductListFetcher) wrapped in Suspense
 * to provide a smooth loading experience with Skeletons.
 */
export default async function ProductListPage({
  params,
  searchParams,
}: ProductListPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  // Auth and store verification stay in the main page to handle notFound/redirects fast
  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(
    subdomain.toLowerCase(),
    dbUser.id
  );

  if (!store) {
    notFound();
  }

  return (
    <ContainerInner className='grow flex flex-col'>
      <Suspense fallback={<ProductListSkeleton />}>
        <ProductListFetcher
          storeId={store.id}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </ContainerInner>
  );
}
