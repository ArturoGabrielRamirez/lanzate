import { getTranslations } from "next-intl/server";

import { DetailSummaryCard } from "@/features/global/components/detail-summary-card";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { getOrderReservationDeadlineData } from "@/features/sales/data/get-order-reservation-deadline.data";
import type { OrderDetailInfoFetcherProps } from "@/features/sales/types/order-detail.types";
import { buildOrderSummary } from "@/features/sales/utils/build-order-summary";

/** The summary card at the top of the order detail: the order (cached by the action) and whether its stock is held. */
export async function OrderSummaryFetcher({ orderId, storeId }: OrderDetailInfoFetcherProps) {
  const [t, result, deadline] = await Promise.all([
    getTranslations("orders"),
    getOrderDetailAction(orderId, storeId),
    getOrderReservationDeadlineData(orderId),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <DetailSummaryCard
      {...buildOrderSummary(result.payload, deadline.expiresAt !== null, (key, values) =>
        t(key as Parameters<typeof t>[0], values),
      )}
    />
  );
}
