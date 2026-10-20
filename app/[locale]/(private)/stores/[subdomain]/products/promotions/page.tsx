import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { SaleEventListFetcher } from '@/features/sale-events/components/sale-event-list-fetcher';
import { SaleEventListSkeleton } from '@/features/sale-events/components/sale-event-list-skeleton';
import { SaleEventsPageContent } from '@/features/sale-events/components/sale-events-page-content';
import type { PromotionsPageProps } from '@/features/sale-events/types';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.saleEvents');
  return {
    title: t('pageTitle'),
  };
}

/**
 * Promotions (Sale Events) Page
 *
 * Admin page for managing promotional campaigns.
 * Accessible to owners and employees with can_manage_promotions.
 * Uses RSC streaming: SaleEventListFetcher is wrapped in Suspense so
 * the page shell (header, filters) renders immediately while data loads.
 */
export default async function PromotionsPage({ params, searchParams }: PromotionsPageProps) {
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }
  if (accessContext.store.deletedAt) notFound();

  // Promotions management requires owner role or can_manage_promotions permission
  if (!accessContext.isOwner && !accessContext.permissions.can_manage_promotions) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
  }

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <SaleEventsPageContent storeId={accessContext.store.id} subdomain={subdomain}>
        <Suspense fallback={<SaleEventListSkeleton />}>
          <SaleEventListFetcher
            storeId={accessContext.store.id}
            subdomain={subdomain}
            searchParams={resolvedSearchParams}
          />
        </Suspense>
      </SaleEventsPageContent>
    </ContainerInner>
  );
}
