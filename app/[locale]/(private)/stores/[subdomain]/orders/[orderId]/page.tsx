import { Receipt } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailContent } from '@/features/sales/components/order-detail/order-detail-content';
import { OrderDetailKeyboardShortcutsProvider } from '@/features/sales/components/order-detail/order-detail-keyboard-shortcuts-provider';
import { OrderDetailSkeleton } from '@/features/sales/components/order-detail/order-detail-skeleton';
import type { OrderDetailPageProps } from '@/features/sales/types/order-detail.types';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header';
import { getStoreAccessContextData } from '@/features/stores/data';

import type { Metadata } from 'next';

export async function generateMetadata({ params }: OrderDetailPageProps): Promise<Metadata> {
  const { orderId, subdomain } = await params;
  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) return {};

  const result = await getOrderDetailAction(orderId, accessContext.store.id);
  const t = await getTranslations('orders');

  return {
    title: result.payload
      ? t('detail.title', { number: result.payload.saleNumber })
      : t('detail.titleFallback'),
  };
}

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { subdomain, orderId, locale } = await params;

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

  const result = await getOrderDetailAction(orderId, accessContext.store.id);
  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const order = result.payload;

  const tStore = await getTranslations('store.storePageHeader');
  const tOrders = await getTranslations('orders');

  const storeBase = `/${locale}/stores/${subdomain}`;
  const orderTitle = tOrders('detail.title', { number: order.saleNumber });

  const ordersHref = `/${locale}/stores/${subdomain}/orders`

  return (
    <ContainerInner className="grow">
      <OrderDetailKeyboardShortcutsProvider
        ordersHref={ordersHref}
        orderReference={String(order.saleNumber)}
      />
      <Suspense fallback={<OrderDetailSkeleton />}>
        <div className="flex flex-col">
          <StoreDetailPageHeader
            locale={locale}
            subdomain={subdomain}
            title={orderTitle}
            icon={<Receipt className="size-4" />}
            additionalCrumbs={[
              { label: tStore('orders'), href: `${storeBase}/orders` },
              { label: orderTitle },
            ]}
          />
          <OrderDetailContent
            orderId={orderId}
            storeId={accessContext.store.id}
            subdomain={subdomain}
            canProcessRefunds={accessContext.isOwner || accessContext.permissions.can_process_refunds}
            canUpdateOrders={accessContext.isOwner || accessContext.permissions.can_update_orders}
            canUndoHandoverPermission={
              accessContext.isOwner ||
              accessContext.permissions.can_process_refunds ||
              accessContext.permissions.can_manage_store
            }
          />
        </div>
      </Suspense>
    </ContainerInner>
  );
}
