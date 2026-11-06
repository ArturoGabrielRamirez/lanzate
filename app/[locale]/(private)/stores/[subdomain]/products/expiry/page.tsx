import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';


import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { countUntrackedExpiryProductsAction } from '@/features/product-expiry/actions/count-untracked-expiry-products.action';
import { getPendingBatchAdjustmentsCountAction } from '@/features/product-expiry/actions/get-pending-batch-adjustments-count.action';
import { getTrackedExpiryProductsAction } from '@/features/product-expiry/actions/get-tracked-expiry-products.action';
import { ExpiryPendingReportsNotice } from '@/features/product-expiry/components/expiry-pending-reports-notice';
import { ExpiryPermissionsProvider } from '@/features/product-expiry/components/expiry-permissions-provider';
import { ExpiryTrackedSection } from '@/features/product-expiry/components/expiry-tracked-section';
import { ExpiryUntrackedFetcher } from '@/features/product-expiry/components/expiry-untracked-fetcher';
import { ExpiryUntrackedPanel } from '@/features/product-expiry/components/expiry-untracked-panel';
import type { ProductsExpiryPageProps } from '@/features/product-expiry/types';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar');
  return {
    title: t('expiry'),
  };
}

export default async function ProductsExpiryPage({
  params,
  searchParams,
}: ProductsExpiryPageProps) {
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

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

  const [trackedResult, untrackedCountResult, pendingReportsResult, t] = await Promise.all([
    getTrackedExpiryProductsAction(subdomain),
    countUntrackedExpiryProductsAction(subdomain),
    getPendingBatchAdjustmentsCountAction(subdomain),
    getTranslations('store.productExpiry.operationsPage'),
  ]);

  if (trackedResult.hasError || !trackedResult.payload) notFoundOrThrow(trackedResult);
  const trackedProducts = trackedResult.payload;
  const untrackedCount = untrackedCountResult.payload ?? 0;
  const pendingReportsCount = pendingReportsResult.payload ?? 0;

  return (
    <ContainerInner className="grow flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <ExpiryPermissionsProvider {...expiryPermissions} currentUserId={dbUser.id}>
          <ExpiryPendingReportsNotice
            count={pendingReportsCount}
            subdomain={subdomain}
            canApprove={isOwnerOrAdmin}
          />
          <ExpiryTrackedSection
            products={trackedProducts}
            storeId={storeId}
            subdomain={subdomain}
            isOwnerOrAdmin={isOwnerOrAdmin}
            canManageStock={expiryPermissions.canReport}
            pendingCount={pendingReportsCount}
          />
        </ExpiryPermissionsProvider>
      </section>

      <section className="flex flex-col gap-0">
        <ExpiryUntrackedPanel count={untrackedCount}>
          <Suspense
            fallback={
              <div className="px-4 py-6 text-sm text-muted-foreground text-center">
                {t('loading')}
              </div>
            }
          >
            <ExpiryUntrackedFetcher
              subdomain={subdomain}
              search={Array.isArray(resolvedSearchParams.uq) ? resolvedSearchParams.uq[0] : resolvedSearchParams.uq}
            />
          </Suspense>
        </ExpiryUntrackedPanel>
      </section>
    </ContainerInner>
  );
}
