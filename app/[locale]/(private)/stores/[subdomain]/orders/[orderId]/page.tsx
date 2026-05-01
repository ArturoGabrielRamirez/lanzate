import { Receipt } from 'lucide-react';

import { Badge } from '@/features/global/components/badge/badge';
import { fulfillmentTypeIcon } from '@/features/sales/utils/fulfillment-display';
import { lifecycleBadgeVariant, paymentBadgeVariant } from '@/features/sales/utils/order-status-display';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailContent } from '@/features/sales/components/order-detail/order-detail-content';
import type { OrderDetailPageProps } from '@/features/sales/types/order-detail.types';
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

import type { Metadata } from 'next';

export async function generateMetadata({ params }: OrderDetailPageProps): Promise<Metadata> {
  const { orderId, subdomain } = await params;
  const { dbUser } = await requireAuth();
  const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
  if (!store) return {};

  const result = await getOrderDetailAction(orderId, store.id);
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

  const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
  if (!store) notFound();

  const result = await getOrderDetailAction(orderId, store.id);
  if (result.hasError || !result.payload) notFound();

  const order = result.payload;

  const tStore = await getTranslations('store.storePageHeader');
  const tOrders = await getTranslations('orders');

  const storeBase = `/${locale}/stores/${subdomain}`;
  const orderTitle = tOrders('detail.title', { number: order.saleNumber });

  return (
    <ContainerInner className="grow">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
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
            actions={
              <div className="flex items-center gap-1.5">
                <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
                  {tOrders(`lifecycleStatus.${order.lifecycleStatus}`)}
                </Badge>
                <Badge variant={paymentBadgeVariant(order.paymentStatus)} size="sm">
                  {tOrders(`paymentStatus.${order.paymentStatus}`)}
                </Badge>
                {order.fulfillments[0] && (
                  <Badge variant="outline" size="sm">
                    <span className="flex items-center gap-1">
                      {fulfillmentTypeIcon(order.fulfillments[0].type)}
                      {tOrders(`fulfillmentType.${order.fulfillments[0].type}`)}
                    </span>
                  </Badge>
                )}
              </div>
            }
          />
          <OrderDetailContent orderId={orderId} storeId={store.id} subdomain={subdomain} />
        </div>
      </Suspense>
    </ContainerInner>
  );
}
