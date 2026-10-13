import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';


import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { OrderFilters } from '@/features/sales/components/order-filters';
import { OrderListFetcher } from '@/features/sales/components/order-list-fetcher';
import { OrderListSkeleton } from '@/features/sales/components/order-list-skeleton';
import type { OrdersPageProps } from '@/features/sales/types/components';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data';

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
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  if (
    !accessContext.isOwner &&
    !accessContext.permissions.can_create_orders &&
    !accessContext.permissions.can_update_orders
  ) {
    return (
      <StoreAccessDenied
        storeName={accessContext.store.name}
        backHref={`/${locale}/stores/${subdomain}`}
      />
    );
  }

  return (
    <ContainerInner className="grow flex flex-col gap-4 pt-4 pb-16">
      <OrderFilters />
      <Suspense fallback={<OrderListSkeleton />}>
        <OrderListFetcher
          storeId={accessContext.store.id}
          subdomain={subdomain}
          searchParams={resolvedSearchParams}
        />
      </Suspense>
    </ContainerInner>
  );
}
