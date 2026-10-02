import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { ExpiryTrackedSection } from '@/features/product-expiry/components/expiry-tracked-section';
import { ExpiryUntrackedFetcher } from '@/features/product-expiry/components/expiry-untracked-fetcher';
import { ExpiryUntrackedPanel } from '@/features/product-expiry/components/expiry-untracked-panel';
import { countProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/count-products-without-expiry-tracking.data';
import { getProductsWithExpiryTrackingData } from '@/features/product-expiry/data/get-products-with-expiry-tracking.data';
import type { OperationsExpiryPageProps } from '@/features/product-expiry/types';
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar');
  return {
    title: t('expiry'),
  };
}

export default async function OperationsExpiryPage({
  params,
  searchParams,
}: OperationsExpiryPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await requireStoreAccess(subdomain, dbUser.id, 'can_manage_stock');

  const storeId = accessContext.store.id;
  const isOwnerOrAdmin = accessContext.isOwner;

  const [trackedProducts, untrackedCount, t] = await Promise.all([
    getProductsWithExpiryTrackingData(storeId),
    countProductsWithoutExpiryTrackingData(storeId),
    getTranslations('store.productExpiry.operationsPage'),
  ]);

  return (
    <ContainerInner className="grow flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          {t('trackedHeading')}
        </h2>
        <ExpiryTrackedSection
          products={trackedProducts}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
        />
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
              storeId={storeId}
              subdomain={subdomain}
              search={resolvedSearchParams.uq}
            />
          </Suspense>
        </ExpiryUntrackedPanel>
      </section>
    </ContainerInner>
  );
}
