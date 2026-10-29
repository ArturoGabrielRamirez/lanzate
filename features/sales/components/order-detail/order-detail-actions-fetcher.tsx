import { notFound } from "next/navigation";

import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDetailActionsCard } from "@/features/sales/components/order-detail/order-detail-actions-card";
import type { OrderDetailActionsFetcherProps } from "@/features/sales/types/order-detail.types";
import { getOrderRefundLines } from "@/features/sales/utils/get-order-refund-lines";
import { getOrderRefundableEntries } from "@/features/sales/utils/get-order-refundable-entries";

export async function OrderDetailActionsFetcher({ orderId, storeId, canProcessRefunds }: OrderDetailActionsFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

  const order = result.payload;
  // Only SUCCEEDED refunds reduce the refundable balance — must match
  // sumSucceededOrderRefundsData's filter exactly (create-order-refund.service.ts),
  // the function that actually enforces this server-side. OrderRefundStatus also
  // has PENDING/FAILED (schema anticipates async refund processing), and nothing
  // creates those today (every OrderRefund row, in-app or via the MercadoPago
  // webhook, is created with status: 'SUCCEEDED'), but counting them here
  // unconditionally would silently under-display the refundable balance the
  // moment that changes — two independent implementations of the same business
  // rule, only one of which was filtering correctly.
  const refundedTotal = order.refunds
    .filter((refund) => refund.status === 'SUCCEEDED')
    .reduce((sum, refund) => sum + refund.amount, 0);
  const refundableAmount = Math.max(0, order.paidTotal - refundedTotal);

  const entries = getOrderRefundableEntries(order);

  return (
    <OrderDetailActionsCard
      orderId={order.id}
      lifecycleStatus={order.lifecycleStatus}
      refundableAmount={refundableAmount}
      currency={order.currency}
      canProcessRefunds={canProcessRefunds}
      refundableEntries={entries}
      refundLines={getOrderRefundLines(order)}
      hasSucceededRefund={order.refunds.some((refund) => refund.status === 'SUCCEEDED')}
    />
  );
}
