import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';


import { requireAuth } from '@/features/auth/utils';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { OrderListFetcher } from '@/features/sales/components/order-list-fetcher';
import { OrderListSkeleton } from '@/features/sales/components/order-list-skeleton';
import { OrdersToolbar } from '@/features/sales/components/orders-toolbar';
import { countUnpaidOpenOrdersData } from '@/features/sales/data/count-unpaid-open-orders.data';
import type { OrdersPageProps } from '@/features/sales/types/components';
import { buildOrdersBanner } from '@/features/sales/utils/build-orders-banner';
import { canStartSale } from '@/features/sales/utils/can-start-sale';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data';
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

/**
 * Orders Page
 *
 * The store's orders list on ListPageLayout (banner, toolbar, list, footer). The banner warns
 * about open orders that are still unpaid; the toolbar has the filters, the Orders / Withdrawals
 * switch and "Nueva venta". OrderListFetcher is wrapped in Suspense so the shell renders at once.
 */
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
  const storeId = accessContext.store.id;
  const [openWithdrawals, unpaidOpenCount, t] = await Promise.all([
    canSeeWithdrawals ? countOpenWithdrawalRequestsData(storeId) : 0,
    countUnpaidOpenOrdersData(storeId),
    getTranslations('orders.list'),
  ]);
  const banner = buildOrdersBanner(unpaidOpenCount, subdomain, t);

  return (
    <ListPageLayout
      banner={banner ? <ListBanner {...banner} /> : null}
      toolbar={
        <OrdersToolbar
          subdomain={subdomain}
          canSeeWithdrawals={canSeeWithdrawals}
          openWithdrawals={openWithdrawals}
          canSell={canStartSale(accessContext)}
        />
      }
    >
      {/* The footer (paginator) lives in OrderListContainer: it needs the fetched total */}
      <Suspense fallback={<OrderListSkeleton />}>
        <OrderListFetcher storeId={storeId} subdomain={subdomain} searchParams={resolvedSearchParams} />
      </Suspense>
    </ListPageLayout>
  );
}
