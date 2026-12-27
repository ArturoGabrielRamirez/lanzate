import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { countUntrackedExpiryProductsAction } from '@/features/product-expiry/actions/count-untracked-expiry-products.action';
import { getPendingBatchAdjustmentsCountAction } from '@/features/product-expiry/actions/get-pending-batch-adjustments-count.action';
import { getTrackedExpiryProductsAction } from '@/features/product-expiry/actions/get-tracked-expiry-products.action';
import { ExpiryListBodySkeleton } from '@/features/product-expiry/components/expiry-list-body-skeleton';
import { ExpiryListSwitcher } from '@/features/product-expiry/components/expiry-list-switcher';
import { ExpiryPermissionsProvider } from '@/features/product-expiry/components/expiry-permissions-provider';
import { ExpiryUntrackedFetcher } from '@/features/product-expiry/components/expiry-untracked-fetcher';
import { EXPIRY_LIST_VIEWS } from '@/features/product-expiry/constants';
import type { ProductsExpiryPageProps } from '@/features/product-expiry/types';
import { buildExpiryBanners } from '@/features/product-expiry/utils/build-expiry-banners';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { parseExpiryListParams } from '@/features/product-expiry/utils/parse-expiry-list-params';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar');
  return {
    title: t('expiry'),
  };
}

/**
 * Lots / expiry control. The search params are parsed once (`parseExpiryListParams`) and both
 * lists are filtered, sorted and paged on the server: the tracked one here (every tracked product
 * is read, so the banners and the branch options count all of them), the untracked one in its own
 * fetcher (paged in the query), only while that view is on.
 */
export default async function ProductsExpiryPage({
  params,
  searchParams,
}: ProductsExpiryPageProps) {
  const { subdomain, locale } = await params;
  const query = parseExpiryListParams(await searchParams);

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }
  if (accessContext.store.deletedAt) notFound();

  if (
    !accessContext.isOwner &&
    !accessContext.permissions.can_manage_stock &&
    !accessContext.permissions.can_approve_batch_adjustments
  ) {
    return (
      <StoreAccessDenied
        storeName={accessContext.store.name}
        backHref={`/${locale}/stores/${subdomain}`}
      />
    );
  }

  const storeId = accessContext.store.id;
  const isOwnerOrAdmin = accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments;
  const expiryPermissions = getExpiryPermissions(accessContext);
  const showUntracked = query.view === EXPIRY_LIST_VIEWS.UNTRACKED;
  const trackedQuery = {
    search: query.search,
    status: query.status,
    branchId: query.branchId,
    sort: query.sort,
    page: query.page,
    pageSize: query.pageSize,
  };

  const [trackedResult, untrackedCountResult, pendingReportsResult, t] = await Promise.all([
    // In the untracked view the page and the filters of the URL belong to the other list: the
    // tracked one is only read for the banners, the branch options and the toggle count
    getTrackedExpiryProductsAction(
      subdomain,
      showUntracked ? { ...trackedQuery, status: '', branchId: '', page: 1 } : trackedQuery,
    ),
    countUntrackedExpiryProductsAction(subdomain),
    getPendingBatchAdjustmentsCountAction(subdomain),
    getTranslations('store.productExpiry'),
  ]);

  if (trackedResult.hasError || !trackedResult.payload) notFoundOrThrow(trackedResult);
  const tracked = trackedResult.payload;
  const untrackedCount = untrackedCountResult.payload ?? 0;
  const pendingReportsCount = pendingReportsResult.payload ?? 0;

  const banners = buildExpiryBanners(
    { ...tracked.summary, pendingReportsCount, canApprove: isOwnerOrAdmin, subdomain },
    (key, values) => t(key, values),
  );

  // The footer (paginator) is the last child of each list: it needs the fetched total
  const untrackedList = showUntracked && untrackedCount > 0 ? (
    <Suspense fallback={<ExpiryListBodySkeleton withHeader={false} />}>
      <ExpiryUntrackedFetcher
        subdomain={subdomain}
        search={query.search || undefined}
        page={query.page}
        pageSize={query.pageSize}
      />
    </Suspense>
  ) : null;

  return (
    <ExpiryPermissionsProvider {...expiryPermissions} currentUserId={dbUser.id}>
      <ExpiryListSwitcher
        banner={
          banners.length > 0 ? (
            <>
              {banners.map((banner) => (
                <ListBanner key={banner.variant} {...banner} />
              ))}
            </>
          ) : undefined
        }
        trackedProducts={tracked.products}
        trackedTotal={tracked.total}
        trackedPage={tracked.page}
        pageSize={query.pageSize}
        trackedCount={tracked.trackedCount}
        branches={tracked.branches}
        storeId={storeId}
        subdomain={subdomain}
        isOwnerOrAdmin={isOwnerOrAdmin}
        canManageStock={expiryPermissions.canReport}
        pendingCount={pendingReportsCount}
        untrackedCount={untrackedCount}
        untrackedList={untrackedList}
      />
    </ExpiryPermissionsProvider>
  );
}
