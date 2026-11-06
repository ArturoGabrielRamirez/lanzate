
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getOrderDetailAction } from "@/features/sales/actions/get-order-detail.action";
import { OrderDetailActionsCard } from "@/features/sales/components/order-detail/order-detail-actions-card";
import { getOrderReopenBlockerData } from "@/features/sales/data/get-order-reopen-blocker.data";
import type { OrderDetailActionsFetcherProps } from "@/features/sales/types/order-detail.types";
import { getOrderRefundLines } from "@/features/sales/utils/get-order-refund-lines";
import { getOrderRefundableEntries } from "@/features/sales/utils/get-order-refundable-entries";
import { isPanelRefundAwaitingItems } from "@/features/sales/utils/panel-refunds";

export async function OrderDetailActionsFetcher({ orderId, storeId, canProcessRefunds, canUpdateOrders }: OrderDetailActionsFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const order = result.payload;
  // "Reactivar pedido" (M23): only on a cancelled order, for whoever can update orders
  const reopen =
    order.lifecycleStatus === 'CANCELLED' && canUpdateOrders
      ? { blocker: await getOrderReopenBlockerData(order.id) }
      : null;
  // SUCCEEDED refunds and a MercadoPago refund still PENDING (asked for, not
  // confirmed yet) reduce the refundable balance — the same sum the refund
  // services check (sumSucceededOrderRefundsData with includePending, A1-MP).
  const refundedTotal = order.refunds
    .filter((refund) => refund.status === 'SUCCEEDED' || refund.status === 'PENDING')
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
      panelRefunds={order.refunds
        .filter((refund) => isPanelRefundAwaitingItems(refund, refund.items.length))
        .map((refund) => ({ id: refund.id, amount: refund.amount, processedAt: refund.processedAt ? String(refund.processedAt) : null }))}
      hasSucceededRefund={order.refunds.some((refund) => refund.status === 'SUCCEEDED')}
      hasHandedOverGoods={order.fulfillments.some((fulfillment) => fulfillment.status === 'COMPLETED')}
      reopen={reopen}
    />
  );
}
