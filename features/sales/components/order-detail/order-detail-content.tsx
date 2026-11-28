import { Suspense } from 'react';

import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSummaryCardSkeleton } from '@/features/global/components/detail-summary-card';
import { DetailRowsSkeleton } from '@/features/global/components/details-card/detail-rows-skeleton';
import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import { DetailsCardSkeleton } from '@/features/global/components/details-card/details-card-skeleton';
import { MpChargebackFetcher } from '@/features/sales/components/order-detail/mp-chargeback-fetcher';
import { OfflineSaleFetcher } from '@/features/sales/components/order-detail/offline-sale-fetcher';
import { OrderDetailActionsFetcher } from '@/features/sales/components/order-detail/order-detail-actions-fetcher';
import { OrderDetailFulfillmentFetcher } from '@/features/sales/components/order-detail/order-detail-fulfillment-fetcher';
import { OrderDetailInfoFetcher } from '@/features/sales/components/order-detail/order-detail-info-fetcher';
import { OrderDetailItemsFetcher } from '@/features/sales/components/order-detail/order-detail-items-fetcher';
import { OrderDetailPaymentsFetcher } from '@/features/sales/components/order-detail/order-detail-payments-fetcher';
import { OrderFulfillmentHeroFetcher } from '@/features/sales/components/order-detail/order-fulfillment-hero-fetcher';
import { OrderMpPaymentIssuesFetcher } from '@/features/sales/components/order-detail/order-mp-payment-issues-fetcher';
import { OrderReservationFetcher } from '@/features/sales/components/order-detail/order-reservation-fetcher';
import { OrderStockAlertFetcher } from '@/features/sales/components/order-detail/order-stock-alert-fetcher';
import { OrderSummaryFetcher } from '@/features/sales/components/order-detail/order-summary-fetcher';
import {
  ORDER_ACTIONS_SKELETON_CLASSNAME,
  ORDER_DETAIL_SKELETON_SECTIONS,
  ORDER_FULFILLMENT_SKELETON_CLASSNAME,
  ORDER_ITEMS_SKELETON_ROWS,
  ORDER_PAYMENTS_SKELETON_CLASSNAME,
  ORDER_PICKUP_SKELETON_CLASSNAME,
} from '@/features/sales/constants';
import type { OrderDetailContentProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailContent({ orderId, storeId, subdomain, canProcessRefunds, canUpdateOrders, canUndoHandoverPermission }: OrderDetailContentProps) {
  return (
    <DetailPageLayout
      topSection={
        <Suspense fallback={<DetailSummaryCardSkeleton />}>
          <OrderSummaryFetcher orderId={orderId} storeId={storeId} />
        </Suspense>
      }
      leftColumn={
        <Suspense fallback={<DetailsCardSkeleton tiles={4} sections={ORDER_DETAIL_SKELETON_SECTIONS} subheader={false} />}>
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
          <Suspense fallback={<DetailSideCardSkeleton className={ORDER_FULFILLMENT_SKELETON_CLASSNAME} />}>
            <OrderFulfillmentHeroFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={<DetailSideCardSkeleton className={ORDER_PAYMENTS_SKELETON_CLASSNAME} />}>
            <OrderDetailPaymentsFetcher orderId={orderId} storeId={storeId} canUpdateOrders={canUpdateOrders} canProcessRefunds={canProcessRefunds} />
          </Suspense>
          <Suspense fallback={<DetailSideCardSkeleton className={ORDER_PICKUP_SKELETON_CLASSNAME} />}>
            <OrderDetailFulfillmentFetcher
              orderId={orderId}
              storeId={storeId}
              subdomain={subdomain}
              canUndoHandoverPermission={canUndoHandoverPermission}
            />
          </Suspense>
          <Suspense fallback={<DetailSideCardSkeleton className={ORDER_ACTIONS_SKELETON_CLASSNAME} />}>
            <OrderDetailActionsFetcher orderId={orderId} storeId={storeId} canProcessRefunds={canProcessRefunds} canUpdateOrders={canUpdateOrders} />

          </Suspense>
        </>
      }
      bottomSection={
        <Suspense fallback={<DetailRowsSkeleton rows={ORDER_ITEMS_SKELETON_ROWS} />}>
          <OrderDetailItemsFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
        </Suspense>
      }
    />
  );
}
