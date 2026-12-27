import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDetailsCard } from "@/features/sales/components/order-detail/order-details-card";
import type { OrderDetailInfoFetcherProps } from "@/features/sales/types/order-detail.types";

/**
 * The order details card. The "Order's activity" timeline (`OrderDetailTimelineFetcher`) is hidden
 * for now: the card shows the progress of the order as tiles instead, and the timeline component
 * stays in place.
 */
export async function OrderDetailInfoFetcher({ orderId, storeId }: OrderDetailInfoFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return <OrderDetailsCard order={result.payload} />;
}
