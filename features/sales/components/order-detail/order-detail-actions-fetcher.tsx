import { notFound } from "next/navigation";

import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDetailActionsCard } from "@/features/sales/components/order-detail/order-detail-actions-card";
import type { OrderDetailActionsFetcherProps } from "@/features/sales/types/order-detail.types";

export async function OrderDetailActionsFetcher({ orderId, storeId, canProcessRefunds }: OrderDetailActionsFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

  const order = result.payload;
  const refundedTotal = order.refunds.reduce((sum, refund) => sum + refund.amount, 0);
  const refundableAmount = Math.max(0, order.paidTotal - refundedTotal);

  return (
    <OrderDetailActionsCard
      orderId={order.id}
      lifecycleStatus={order.lifecycleStatus}
      refundableAmount={refundableAmount}
      currency={order.currency}
      canProcessRefunds={canProcessRefunds}
    />
  );
}
