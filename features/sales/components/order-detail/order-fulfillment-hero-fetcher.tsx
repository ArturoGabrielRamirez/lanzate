
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderFulfillmentHeroCard } from "@/features/sales/components/order-detail/order-fulfillment-hero-card";
import type { OrderFulfillmentHeroFetcherProps } from "@/features/sales/types/order-detail.types";

export async function OrderFulfillmentHeroFetcher({ orderId, storeId }: OrderFulfillmentHeroFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const { fulfillments, channel, branch } = result.payload;

  return (
    <OrderFulfillmentHeroCard
      fulfillments={fulfillments}
      channel={channel}
      // The fulfillment's branch: a POS sale may be picked up at another branch (M3)
      branchName={fulfillments[0]?.branch?.name ?? branch?.name ?? null}
    />
  );
}
