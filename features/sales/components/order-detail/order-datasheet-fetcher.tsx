import { notFound } from "next/navigation";

import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDatasheetCard } from "@/features/sales/components/order-detail/order-datasheet-card";
import type { OrderDetailSummaryFetcherProps } from "@/features/sales/types/order-detail.types";

export async function OrderDatasheetFetcher({
  orderId,
  storeId,
  subdomain,
}: OrderDetailSummaryFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

  return <OrderDatasheetCard order={result.payload} subdomain={subdomain} />;
}
