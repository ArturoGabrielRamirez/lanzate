import { Suspense } from 'react';

import { OrderDetailActionsFetcher } from '@/features/sales/components/order-detail/order-detail-actions-fetcher';
import { OrderDetailCardSkeleton } from '@/features/sales/components/order-detail/order-detail-card-skeleton';
import { OrderDetailFulfillmentFetcher } from '@/features/sales/components/order-detail/order-detail-fulfillment-fetcher';
import { OrderDetailInfoFetcher } from '@/features/sales/components/order-detail/order-detail-info-fetcher';
import { OrderDetailItemsFetcher } from '@/features/sales/components/order-detail/order-detail-items-fetcher';
import { OrderDetailPaymentsFetcher } from '@/features/sales/components/order-detail/order-detail-payments-fetcher';
import { OrderDetailSectionSkeleton } from '@/features/sales/components/order-detail/order-detail-section-skeleton';
import { OrderFulfillmentHeroFetcher } from '@/features/sales/components/order-detail/order-fulfillment-hero-fetcher';
import type { OrderDetailContentProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailContent({ orderId, storeId, subdomain }: OrderDetailContentProps) {
  return (
    <div className="flex flex-col gap-5 @container">
      {/* 2-col — details+timeline (left) + hero/fulfillment/payments/actions (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1.1fr] gap-4 xl:gap-6">
        <Suspense fallback={<OrderDetailCardSkeleton className="h-96" />}>
          <OrderDetailInfoFetcher orderId={orderId} storeId={storeId} />
        </Suspense>
        <div className="flex flex-col gap-4 xl:gap-6 min-w-0">
          <Suspense fallback={<OrderDetailCardSkeleton className="h-56" />}>
            <OrderFulfillmentHeroFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailPaymentsFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
          <Suspense fallback={<OrderDetailSectionSkeleton />}>
            <OrderDetailFulfillmentFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
          </Suspense>
          <Suspense fallback={<OrderDetailCardSkeleton className="h-40" />}>
            <OrderDetailActionsFetcher orderId={orderId} storeId={storeId} />
          </Suspense>
        </div>
      </div>
      {/* Items: full-width below the grid */}
      <Suspense fallback={<OrderDetailSectionSkeleton />}>
        <OrderDetailItemsFetcher orderId={orderId} storeId={storeId} subdomain={subdomain} />
      </Suspense>
    </div>
  );
}
