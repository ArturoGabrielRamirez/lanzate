import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { ProductFilters } from '@/features/products/components/product-filters';
import { ProductListFetcher } from '@/features/products/components/product-list-fetcher';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';
import type { ProductListPageProps } from '@/features/products/types';
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.storePageHeader');
  const tDesc = await getTranslations('store.meta.products');

  return {
    title: tTitle('products'),
    description: tDesc('description'),
  };
}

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

  const { dbUser } = await requireAuth();

  const accessContext = await requireStoreAccess(subdomain, dbUser.id, 'can_create_products');

  return (
    <ContainerInner className='grow flex flex-col gap-4'>
      <ProductFilters storeId={accessContext.store.id} />
      <Suspense fallback={<ProductListSkeleton />}>
        <ProductListFetcher
          storeId={accessContext.store.id}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </ContainerInner>
  );
}
