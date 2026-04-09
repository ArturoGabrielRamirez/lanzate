import { Suspense } from 'react';


import { OrderDetailCardSkeleton } from '@/features/sales/components/order-detail/order-detail-card-skeleton';
import { OrderDetailCustomerFetcher } from '@/features/sales/components/order-detail/order-detail-customer-fetcher';
import { OrderDetailFulfillmentFetcher } from '@/features/sales/components/order-detail/order-detail-fulfillment-fetcher';
import { OrderDetailItemsFetcher } from '@/features/sales/components/order-detail/order-detail-items-fetcher';
import { OrderDetailPaymentsFetcher } from '@/features/sales/components/order-detail/order-detail-payments-fetcher';
import { OrderDetailSectionSkeleton } from '@/features/sales/components/order-detail/order-detail-section-skeleton';
import { OrderDetailSummaryFetcher } from '@/features/sales/components/order-detail/order-detail-summary-fetcher';
import type { OrderDetailContentProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailContent({ orderId, storeId, subdomain }: OrderDetailContentProps) {
  return (
    <div className="flex flex-col gap-8">
      {/* Header: summary (left) + customer (right) */}
      <div className="grid grid-cols-1 gap-4 lg:gap-6 md:grid-cols-2">
        <Suspense fallback={<OrderDetailCardSkeleton className="h-80" />}>
          <OrderDetailSummaryFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
        </Suspense>
        <Suspense fallback={<OrderDetailCardSkeleton className="h-80" />}>
          <OrderDetailCustomerFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
        </Suspense>
      </div>

      {/* Line items */}
      <Suspense fallback={<OrderDetailSectionSkeleton />}>
        <OrderDetailItemsFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
      </Suspense>

      {/* Payments */}
      <Suspense fallback={<OrderDetailSectionSkeleton />}>
        <OrderDetailPaymentsFetcher orderId={orderId} storeId={storeId} />
      </Suspense>

      {/* Fulfillment */}
      <Suspense fallback={<OrderDetailSectionSkeleton />}>
        <OrderDetailFulfillmentFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
      </Suspense>
    </div>
  );
}
