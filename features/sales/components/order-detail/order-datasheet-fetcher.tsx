import { notFound } from "next/navigation";

import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDatashetCard } from "@/features/sales/components/order-detail/order-datasheet-card";
import type { OrderDetailSummaryFetcherProps } from "@/features/sales/types/order-detail.types";

export async function OrderDatashetFetcher({
  orderId,
  storeId,
  subdomain,
}: OrderDetailSummaryFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

  return <OrderDatashetCard order={result.payload} subdomain={subdomain} />;
}
