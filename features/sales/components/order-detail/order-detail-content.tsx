import { Suspense } from 'react';

import { OrderDetailCardSkeleton } from '@/features/sales/components/order-detail/order-detail-card-skeleton';
import { OrderDetailFulfillmentFetcher } from '@/features/sales/components/order-detail/order-detail-fulfillment-fetcher';
import { OrderDetailItemsFetcher } from '@/features/sales/components/order-detail/order-detail-items-fetcher';
import { OrderDetailPaymentsFetcher } from '@/features/sales/components/order-detail/order-detail-payments-fetcher';
import { OrderDetailSectionSkeleton } from '@/features/sales/components/order-detail/order-detail-section-skeleton';
import { OrderDetailSummaryFetcher } from '@/features/sales/components/order-detail/order-detail-summary-fetcher';
import { OrderDetailTimelineFetcher } from '@/features/sales/components/order-detail/order-detail-timeline-fetcher';
import type { OrderDetailContentProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailContent({ orderId, storeId, subdomain }: OrderDetailContentProps) {
  return (
    <div className="flex flex-col gap-6 @container">
      {/* Top: 2-col — timeline (left) + summary (right) */}
      <Suspense fallback={<OrderDetailCardSkeleton className="h-80" />}>
        <OrderDetailTimelineFetcher orderId={orderId} storeId={storeId} />
      </Suspense>
      <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-4 @3xl:gap-6 items-start">

        <Suspense fallback={<OrderDetailCardSkeleton className="h-80" />}>
          <OrderDetailSummaryFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
        </Suspense>
        <div className="flex flex-col gap-4 @3xl:gap-6 w-full">
          {/* Rest: full-width sections */}
          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailItemsFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
          </Suspense>

          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailPaymentsFetcher orderId={orderId} storeId={storeId} />
          </Suspense>

          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailFulfillmentFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
