import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { getPendingBatchAdjustmentsCountAction } from '@/features/product-expiry/actions/get-pending-batch-adjustments-count.action';
import { ExpiryPermissionsProvider } from '@/features/product-expiry/components/expiry-permissions-provider';
import { ExpiryReportsFetcher } from '@/features/product-expiry/components/expiry-reports-fetcher';
import { ExpiryReportsFilters } from '@/features/product-expiry/components/expiry-reports-filters';
import { ExpiryReportsSkeleton } from '@/features/product-expiry/components/expiry-reports-skeleton';
import type { ProductsExpiryPageProps } from '@/features/product-expiry/types';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.productExpiry.reportsPage');
  return {
    title: t('pageTitle'),
  };
}

/**
 * Full history of BatchAdjustment reports for the store — the destination of
 * "Ver todos los reportes" (recent-reports-dialog.tsx) and "Ver historial de
 * este lote" (batch-row-actions.tsx, via the `batchId` filter). Same access
 * gate as /products/expiry/(list)/page.tsx. Built on ListPageLayout (toolbar, list,
 * footer); filters and paging are read from the URL and applied on the server.
 */
export default async function ExpiryReportsPage({
  params,
  searchParams,
}: ProductsExpiryPageProps) {
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) notFound();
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

  const isOwnerOrAdmin = accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments;
  const pendingReportsResult = await getPendingBatchAdjustmentsCountAction(subdomain);
  const pendingReportsCount = pendingReportsResult.payload ?? 0;

  const t = await getTranslations('store.productExpiry.reportsPage');
  const batchFilter = Array.isArray(resolvedSearchParams.batchId)
    ? resolvedSearchParams.batchId[0]
    : resolvedSearchParams.batchId;

  return (
    <ExpiryPermissionsProvider {...getExpiryPermissions(accessContext)} currentUserId={dbUser.id}>
      <ListPageLayout
        // The one notice the page has: the list is scoped to a single batch (the link to clear it is in the toolbar)
        banner={batchFilter ? <ListBanner variant="info" message={t('batchFilterNotice')} /> : undefined}
        toolbar={<ExpiryReportsFilters pendingCount={pendingReportsCount} />}
      >
        {/* The footer (paginator) is the last child of the fetched list: it needs the fetched total */}
        <Suspense fallback={<ExpiryReportsSkeleton />}>
          <ExpiryReportsFetcher
            subdomain={subdomain}
            isOwnerOrAdmin={isOwnerOrAdmin}
            searchParams={resolvedSearchParams}
          />
        </Suspense>
      </ListPageLayout>
    </ExpiryPermissionsProvider>
  );
}
