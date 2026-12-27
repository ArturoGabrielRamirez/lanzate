import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { SaleEventListFetcher } from '@/features/sale-events/components/sale-event-list-fetcher';
import { SaleEventListSkeleton } from '@/features/sale-events/components/sale-event-list-skeleton';
import { SaleEventsPageContent } from '@/features/sale-events/components/sale-events-page-content';
import { countSaleEventsEndingSoonData } from '@/features/sale-events/data/count-sale-events-ending-soon.data';
import type { PromotionsPageProps } from '@/features/sale-events/types';
import { buildSaleEventsBanner } from '@/features/sale-events/utils/build-sale-events-banner';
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
 * Built on ListPageLayout (banner, toolbar, list, footer). Uses RSC streaming:
 * SaleEventListFetcher is wrapped in Suspense so the page shell (banner, toolbar)
 * renders immediately while data loads.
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

  const storeId = accessContext.store.id;
  const [endingSoonCount, t] = await Promise.all([
    countSaleEventsEndingSoonData(storeId),
    getTranslations('store.saleEvents'),
  ]);
  const banner = buildSaleEventsBanner(endingSoonCount, t);

  return (
    <ListPageLayout
      banner={banner ? <ListBanner {...banner} /> : null}
      toolbar={<SaleEventsPageContent storeId={storeId} subdomain={subdomain} />}
    >
      {/* The footer (paginator) lives in SaleEventListContainer: it needs the fetched total */}
      <Suspense fallback={<SaleEventListSkeleton />}>
        <SaleEventListFetcher storeId={storeId} subdomain={subdomain} searchParams={resolvedSearchParams} />
      </Suspense>
    </ListPageLayout>
  );
}
