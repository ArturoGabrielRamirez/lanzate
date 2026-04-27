import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { PageHeader } from '@/features/global/components/page-header/page-header';
import type { BreadcrumbEntry } from '@/features/global/types/page-header.types';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailContent } from '@/features/sales/components/order-detail/order-detail-content';
import { OrderDetailKeyboardShortcutsProvider } from '@/features/sales/components/order-detail/order-detail-keyboard-shortcuts-provider';
import type { OrderDetailPageProps } from '@/features/sales/types/order-detail.types';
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

  const t = await getTranslations('layout.bottomNav');
  const tStore = await getTranslations('store.storePageHeader');
  const tOrders = await getTranslations('orders');

  const storeBase = `/${locale}/stores/${subdomain}`;
  const breadcrumbs: BreadcrumbEntry[] = [
    { label: t('stores'), href: `/${locale}/stores` },
    { label: subdomain, href: storeBase },
    { label: tStore('orders'), href: `${storeBase}/orders` },
    { label: tOrders('detail.title', { number: order.saleNumber }) },
  ];

  const ordersHref = `/${locale}/stores/${subdomain}/orders`

  return (
    <ContainerInner className="grow">
      <OrderDetailKeyboardShortcutsProvider
        ordersHref={ordersHref}
        orderReference={String(order.saleNumber)}
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <div className="flex flex-col">
          <PageHeader
            title={tOrders('detail.title', { number: order.saleNumber })}
            breadcrumbs={breadcrumbs}
          />
          <OrderDetailContent orderId={orderId} storeId={store.id} subdomain={subdomain} />
        </div>
      </Suspense>
    </ContainerInner>
  );
}
