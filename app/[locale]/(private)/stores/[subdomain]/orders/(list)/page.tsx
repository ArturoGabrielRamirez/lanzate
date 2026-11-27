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
import { OrdersViewToggle } from '@/features/withdrawal-requests/components/orders-view-toggle';
import { countOpenWithdrawalRequestsData } from '@/features/withdrawal-requests/data/count-open-withdrawal-requests.data';
import { canManageWithdrawals } from '@/features/withdrawal-requests/utils/can-manage-withdrawals';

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

  // The owner and whoever can update orders also handle the withdrawal requests: they get the switch
  const canSeeWithdrawals = canManageWithdrawals(accessContext);
  const openWithdrawals = canSeeWithdrawals ? await countOpenWithdrawalRequestsData(accessContext.store.id) : 0;

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <OrderFilters
        trailingActions={
          canSeeWithdrawals ? <OrdersViewToggle subdomain={subdomain} active="orders" openWithdrawals={openWithdrawals} /> : undefined
        }
      />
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
