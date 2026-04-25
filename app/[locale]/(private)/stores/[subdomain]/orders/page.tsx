import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { OrderFilters } from '@/features/sales/components/order-filters';
import { OrderListFetcher } from '@/features/sales/components/order-list-fetcher';
import { OrderListSkeleton } from '@/features/sales/components/order-list-skeleton';
import type { OrdersPageProps } from '@/features/sales/types/components';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.storePageHeader');
  const tDesc = await getTranslations('store.sidebar');

  return {
    title: tTitle('orders'),
    description: tDesc('orders'),
  };
}

export default async function OrdersPage({ params, searchParams }: OrdersPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), dbUser.id);

  if (!store) {
    notFound();
  }

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <OrderFilters />
      <Suspense fallback={<OrderListSkeleton />}>
        <OrderListFetcher
          storeId={store.id}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </ContainerInner>
  );
}
