import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { getPendingBatchAdjustmentsCountAction } from '@/features/product-expiry/actions/get-pending-batch-adjustments-count.action';
import { ExpiryPermissionsProvider } from '@/features/product-expiry/components/expiry-permissions-provider';
import { ExpiryReportsFetcher } from '@/features/product-expiry/components/expiry-reports-fetcher';
import { ExpiryReportsFilters } from '@/features/product-expiry/components/expiry-reports-filters';
import { ExpiryReportsIntro } from '@/features/product-expiry/components/expiry-reports-intro';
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
 * gate as /products/expiry/page.tsx.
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

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <ExpiryPermissionsProvider {...getExpiryPermissions(accessContext)} currentUserId={dbUser.id}>
        <ExpiryReportsIntro subdomain={subdomain} canApprove={isOwnerOrAdmin} />

        <ExpiryReportsFilters pendingCount={pendingReportsCount} />

        <Suspense fallback={<ExpiryReportsSkeleton />}>
          <ExpiryReportsFetcher
            subdomain={subdomain}
            isOwnerOrAdmin={isOwnerOrAdmin}
            searchParams={resolvedSearchParams}
          />
        </Suspense>
      </ExpiryPermissionsProvider>
    </ContainerInner>
  );
}
