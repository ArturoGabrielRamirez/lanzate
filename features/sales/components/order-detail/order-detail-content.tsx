import { Suspense } from 'react';

import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { MpChargebackFetcher } from '@/features/sales/components/order-detail/mp-chargeback-fetcher';
import { OfflineSaleFetcher } from '@/features/sales/components/order-detail/offline-sale-fetcher';
import { OrderDetailActionsFetcher } from '@/features/sales/components/order-detail/order-detail-actions-fetcher';
import { OrderDetailCardSkeleton } from '@/features/sales/components/order-detail/order-detail-card-skeleton';
import { OrderDetailFulfillmentFetcher } from '@/features/sales/components/order-detail/order-detail-fulfillment-fetcher';
import { OrderDetailInfoFetcher } from '@/features/sales/components/order-detail/order-detail-info-fetcher';
import { OrderDetailItemsFetcher } from '@/features/sales/components/order-detail/order-detail-items-fetcher';
import { OrderDetailPaymentsFetcher } from '@/features/sales/components/order-detail/order-detail-payments-fetcher';
import { OrderDetailSectionSkeleton } from '@/features/sales/components/order-detail/order-detail-section-skeleton';
import { OrderFulfillmentHeroFetcher } from '@/features/sales/components/order-detail/order-fulfillment-hero-fetcher';
import { OrderMpPaymentIssuesFetcher } from '@/features/sales/components/order-detail/order-mp-payment-issues-fetcher';
import { OrderReservationFetcher } from '@/features/sales/components/order-detail/order-reservation-fetcher';
import { OrderStockAlertFetcher } from '@/features/sales/components/order-detail/order-stock-alert-fetcher';
import type { OrderDetailContentProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailContent({ orderId, storeId, subdomain, canProcessRefunds, canUpdateOrders, canUndoHandoverPermission }: OrderDetailContentProps) {
  return (
    <DetailPageLayout
      leftColumn={
        <Suspense fallback={<OrderDetailCardSkeleton className="h-96" />}>
          <OrderDetailInfoFetcher orderId={orderId} storeId={storeId} />
        </Suspense>
      }
      rightColumn={
        <>
          <Suspense fallback={null}>
            <MpChargebackFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={null}>
            <OfflineSaleFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={null}>
            <OrderMpPaymentIssuesFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={null}>
            <OrderReservationFetcher orderId={orderId} storeId={storeId} canUpdateOrders={canUpdateOrders} />
          </Suspense>
          <Suspense fallback={null}>
            <OrderStockAlertFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={<OrderDetailCardSkeleton className="h-56" />}>
            <OrderFulfillmentHeroFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailPaymentsFetcher orderId={orderId} storeId={storeId} canUpdateOrders={canUpdateOrders} canProcessRefunds={canProcessRefunds} />
          </Suspense>
          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailFulfillmentFetcher
              orderId={orderId}
              storeId={storeId}
              subdomain={subdomain}
              canUndoHandoverPermission={canUndoHandoverPermission}
            />
          </Suspense>
          <Suspense fallback={<OrderDetailCardSkeleton className="h-40" />}>
            <OrderDetailActionsFetcher orderId={orderId} storeId={storeId} canProcessRefunds={canProcessRefunds} canUpdateOrders={canUpdateOrders} />
          </Suspense>
        </>
      }
      bottomSection={
        <Suspense fallback={<OrderDetailSectionSkeleton />}>
          <OrderDetailItemsFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
        </Suspense>
      }
    />
  );
}
