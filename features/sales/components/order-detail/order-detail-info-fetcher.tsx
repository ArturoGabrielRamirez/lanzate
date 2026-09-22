import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDetailCardSkeleton } from "@/features/sales/components/order-detail/order-detail-card-skeleton";
import { OrderDetailTimelineFetcher } from "@/features/sales/components/order-detail/order-detail-timeline-fetcher";
import { OrderDetailsCard } from "@/features/sales/components/order-detail/order-details-card";
import type { OrderDetailInfoFetcherProps } from "@/features/sales/types/order-detail.types";

export async function OrderDetailInfoFetcher({ orderId, storeId }: OrderDetailInfoFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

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
