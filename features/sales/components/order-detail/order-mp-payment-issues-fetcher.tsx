import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderMpPaymentIssuesAlert } from '@/features/sales/components/order-detail/order-mp-payment-issues-alert';
import type { OrderStockAlertFetcherProps } from '@/features/sales/types/order-detail.types';
import { getMpPaymentIssues } from '@/features/sales/utils/mp-payment-issues';

export async function OrderMpPaymentIssuesFetcher({ orderId, storeId }: OrderStockAlertFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);
  if (result.hasError || !result.payload) return null;

  const issues = getMpPaymentIssues(result.payload.events);
  if (issues.length === 0) return null;

  return <OrderMpPaymentIssuesAlert issues={issues} currency={result.payload.currency} />;
}
