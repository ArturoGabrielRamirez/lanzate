import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';


import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { countUntrackedExpiryProductsAction } from '@/features/product-expiry/actions/count-untracked-expiry-products.action';
import { getPendingBatchAdjustmentsCountAction } from '@/features/product-expiry/actions/get-pending-batch-adjustments-count.action';
import { getTrackedExpiryProductsAction } from '@/features/product-expiry/actions/get-tracked-expiry-products.action';
import { ExpiryListSwitcher } from '@/features/product-expiry/components/expiry-list-switcher';
import { ExpiryPendingReportsNotice } from '@/features/product-expiry/components/expiry-pending-reports-notice';
import { ExpiryPermissionsProvider } from '@/features/product-expiry/components/expiry-permissions-provider';
import { ExpiryUntrackedFetcher } from '@/features/product-expiry/components/expiry-untracked-fetcher';
import { EXPIRY_LIST_SEARCH_PARAM, EXPIRY_LIST_VIEWS } from '@/features/product-expiry/constants';
import type { ProductsExpiryPageProps } from '@/features/product-expiry/types';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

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

  // Only the untracked view needs its list from the server (the tracked one is already loaded)
  const showUntracked = firstParam(resolvedSearchParams.view) === EXPIRY_LIST_VIEWS.UNTRACKED;
  const untrackedList = showUntracked && untrackedCount > 0 ? (
    <Suspense
      fallback={
        <div className="px-4 py-6 text-sm text-muted-foreground text-center">
          {t('loading')}
        </div>
      }
    >
      <ExpiryUntrackedFetcher
        subdomain={subdomain}
        search={firstParam(resolvedSearchParams[EXPIRY_LIST_SEARCH_PARAM])}
      />
    </Suspense>
  ) : null;

  return (
    <ContainerInner className="grow flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <ExpiryPermissionsProvider {...expiryPermissions} currentUserId={dbUser.id}>
          <ExpiryPendingReportsNotice
            count={pendingReportsCount}
            subdomain={subdomain}
            canApprove={isOwnerOrAdmin}
          />
          <ExpiryListSwitcher
            trackedProducts={trackedProducts}
            storeId={storeId}
            subdomain={subdomain}
            isOwnerOrAdmin={isOwnerOrAdmin}
            canManageStock={expiryPermissions.canReport}
            pendingCount={pendingReportsCount}
            untrackedCount={untrackedCount}
            untrackedList={untrackedList}
          />
        </ExpiryPermissionsProvider>
      </section>
    </ContainerInner>
  );
}
