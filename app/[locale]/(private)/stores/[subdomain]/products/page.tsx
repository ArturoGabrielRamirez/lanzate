import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserEmailData } from '@/features/billing/data/getSubscriptionByUserEmail.data';
import { ContainerInner } from '@/features/global/components/container';
import { ProductFilters } from '@/features/products/components/product-filters';
import { ProductListFetcher } from '@/features/products/components/product-list-fetcher';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';
import type { ProductListPageProps } from '@/features/products/types';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { countStoreProductsData } from '@/features/stores/data';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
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
 * Uses multi-permission access check: owner OR can_create_products OR can_update_products.
 * Derives permission flags to pass down for conditional UI rendering.
 */
export default async function ProductListPage({
  params,
  searchParams,
}: ProductListPageProps) {
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }

  // Access: owner, or has at least one of can_create_products / can_update_products
  const isOwner = accessContext.isOwner;
  const permissions = accessContext.permissions;

  const hasProductAccess =
    isOwner ||
    permissions?.can_create_products ||
    permissions?.can_update_products;

  if (!hasProductAccess) {
    return (
      <StoreAccessDenied
        storeName={accessContext.store.name}
        backHref={`/${locale}/stores/${subdomain}`}
      />
    );
  }

  const storeId = accessContext.store.id;

  // Derive granular permission flags — owners get all
  const canCreate = isOwner || (permissions?.can_create_products ?? false);
  const canEdit = isOwner || (permissions?.can_update_products ?? false);
  const canDelete = isOwner || (permissions?.can_update_products ?? false);
  const canDuplicate = isOwner || (permissions?.can_create_products ?? false);
  const canManageStock = isOwner || (permissions?.can_manage_stock ?? false);

  const [subscription, currentProductCount] = await Promise.all([
    getSubscriptionByUserEmailData(dbUser.email),
    countStoreProductsData(storeId),
  ]);

  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

  return (
    <ContainerInner className='grow flex flex-col gap-4'>
      <ProductFilters
        storeId={storeId}
        accountType={accountType}
        currentProductCount={currentProductCount}
        canCreate={canCreate}
      />
      <Suspense fallback={<ProductListSkeleton />}>
        <ProductListFetcher
          storeId={storeId}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          canDuplicate={canDuplicate}
          canManageStock={canManageStock}
        />
      </Suspense>
    </ContainerInner>
  );
}
