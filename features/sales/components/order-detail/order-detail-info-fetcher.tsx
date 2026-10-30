import { Suspense } from "react";

import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDetailCardSkeleton } from "@/features/sales/components/order-detail/order-detail-card-skeleton";
import { OrderDetailTimelineFetcher } from "@/features/sales/components/order-detail/order-detail-timeline-fetcher";
import { OrderDetailsCard } from "@/features/sales/components/order-detail/order-details-card";
import type { OrderDetailInfoFetcherProps } from "@/features/sales/types/order-detail.types";

export async function OrderDetailInfoFetcher({ orderId, storeId }: OrderDetailInfoFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <OrderDetailsCard
      order={result.payload}
      subheaderSlot={
        <Suspense fallback={<OrderDetailCardSkeleton className="h-16" />}>
          <OrderDetailTimelineFetcher orderId={orderId} storeId={storeId} />
        </Suspense>
      }
    />
  );
}
