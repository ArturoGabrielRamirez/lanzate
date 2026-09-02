import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { SaleEventsPageContent } from '@/features/sale-events/components/sale-events-page-content';
import { SaleEventListFetcher } from '@/features/sale-events/components/sale-event-list-fetcher';
import { SaleEventListSkeleton } from '@/features/sale-events/components/sale-event-list-skeleton';

import type { Metadata } from 'next';

interface PromotionsPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.saleEvents');
  return {
    title: t('pageTitle'),
  };
}

/**
 * Promotions (Sale Events) Page
 *
 * Owner-only admin page for managing promotional campaigns.
 * Uses RSC streaming: SaleEventListFetcher is wrapped in Suspense so
 * the page shell (header, filters) renders immediately while data loads.
 */
export default async function PromotionsPage({ params, searchParams }: PromotionsPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }

  // Promotions management is owner-only
  if (!accessContext.isOwner) {
    notFound();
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
