import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderStockAlert } from '@/features/sales/components/order-detail/order-stock-alert';
import type { OrderStockAlertFetcherProps } from '@/features/sales/types/order-detail.types';
import { getStockWarnings } from '@/features/sales/utils/stock-warnings';

export async function OrderStockAlertFetcher({ orderId, storeId }: OrderStockAlertFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);
  if (result.hasError || !result.payload) return null;

  const warnings = getStockWarnings(result.payload.events);
  if (warnings.length === 0) return null;

  return <OrderStockAlert warnings={warnings} />;
}
