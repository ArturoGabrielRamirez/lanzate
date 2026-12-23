import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserIdData } from '@/features/billing/data/getSubscriptionByUserId.data';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ImportedDraftsBanner } from '@/features/product-import/components/imported-drafts-banner';
import { ProductFilters } from '@/features/products/components/product-filters';
import { ProductListFetcher } from '@/features/products/components/product-list-fetcher';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';
import { countOutOfStockProductsData } from '@/features/products/data/count-out-of-stock-products.data';
import type { ProductListPageProps } from '@/features/products/types';
import { buildProductsBanner } from '@/features/products/utils/build-products-banner';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { countStoreProductsData } from '@/features/stores/data';
import { checkStoreAccess } from '@/features/stores/services/require-store-access.service';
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
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const { accessContext, hasPermission } = await checkStoreAccess(subdomain, dbUser.id, 'can_create_products');

  if (!hasPermission) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
  }

  const storeId = accessContext.store.id;

  // Gates the "Transferir stock" trigger on ProductCardRow (same criterion the
  // server action already enforces in transferInventoryAction via
  // requireStoreAccessForAction(storeId, userId, 'can_manage_stock')) — see
  // docs/inventory-branch-transfer.md hallazgo 2.
  const canManageStock = accessContext.isOwner || accessContext.permissions?.can_manage_stock === true;

  // The same permission the variants tab asks for to change a price, and the server action checks
  const canEdit = accessContext.isOwner || accessContext.permissions?.can_update_products === true;

  // The store's product limit is governed by the OWNER's plan, never the
  // acting employee's own (unrelated) subscription — same reasoning as
  // create-branch.service.ts (docs/account-store-branch-lifecycle.md §7,
  // hallazgo B).
  const [subscription, currentProductCount, outOfStockCount, t] = await Promise.all([
    getSubscriptionByUserIdData(accessContext.store.ownerId),
    countStoreProductsData(storeId),
    countOutOfStockProductsData(storeId),
    getTranslations('products.list'),
  ]);

  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

  const banner = buildProductsBanner(outOfStockCount, t);

  return (
    <ListPageLayout
      banner={
        <>
          <ImportedDraftsBanner storeId={storeId} canActivate={canEdit} />
          {banner ? <ListBanner {...banner} /> : null}
        </>
      }
      toolbar={
        <ProductFilters
          storeId={storeId}
          accountType={accountType}
          currentProductCount={currentProductCount}
        />
      }
    >
      {/* The footer (paginator) lives in ProductListContainer: it needs the fetched total */}
      <Suspense fallback={<ProductListSkeleton />}>
        <ProductListFetcher
          storeId={storeId}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
          canEdit={canEdit}
          canManageStock={canManageStock}
        />
      </Suspense>
    </ListPageLayout>
  );
}
