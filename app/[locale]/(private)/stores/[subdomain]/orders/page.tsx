import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { OrderListFetcher } from '@/features/sales/components/order-list-fetcher';
import { OrderListSkeleton } from '@/features/sales/components/order-list-skeleton';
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

interface OrdersPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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
    <ContainerInner className="grow flex flex-col">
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
