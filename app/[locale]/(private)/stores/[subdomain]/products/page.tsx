import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserIdData } from '@/features/billing/data/getSubscriptionByUserId.data';
import { ContainerInner } from '@/features/global/components/container';
import { ProductFilters } from '@/features/products/components/product-filters';
import { ProductListFetcher } from '@/features/products/components/product-list-fetcher';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';
import type { ProductListPageProps } from '@/features/products/types';
import { countStoreProductsData } from '@/features/stores/data';
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';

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
 *
 * Fetches subscription data to pass accountType to AddProductButtonGate
 * for limit enforcement.
 */
export default async function ProductListPage({
  params,
  searchParams,
}: ProductListPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await requireStoreAccess(subdomain, dbUser.id, 'can_create_products');
  const storeId = accessContext.store.id;

  // The store's product limit is governed by the OWNER's plan, never the
  // acting employee's own (unrelated) subscription — same reasoning as
  // create-branch.service.ts (docs/account-store-branch-lifecycle.md §7,
  // hallazgo B).
  const [subscription, currentProductCount] = await Promise.all([
    getSubscriptionByUserIdData(accessContext.store.ownerId),
    countStoreProductsData(storeId),
  ]);

  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

  const isOwner = accessContext.isOwner;
  const perms = accessContext.permissions ?? null;

  return (
    <ContainerInner className='grow flex flex-col gap-4'>
      <ProductFilters
        storeId={storeId}
        accountType={accountType}
        currentProductCount={currentProductCount}
      />
      <Suspense fallback={<ProductListSkeleton />}>
        <ProductListFetcher
          storeId={storeId}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
          canCreate={isOwner || (perms?.can_create_products ?? false)}
          canEdit={isOwner || (perms?.can_update_products ?? false)}
          canDelete={isOwner}
          canDuplicate={isOwner || (perms?.can_create_products ?? false)}
          canManageStock={isOwner || (perms?.can_manage_stock ?? false)}
        />
      </Suspense>
    </ContainerInner>
  );
}
