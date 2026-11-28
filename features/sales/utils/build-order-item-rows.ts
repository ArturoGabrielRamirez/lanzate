import { formatCurrency } from '@/features/global/utils/format-currency';
import type { Order, OrderItemRow } from '@/features/sales/types/order-detail.types';

/** One row per line of the order, for the "Products" section of the details card. */
export function buildOrderItemRows(items: Order['items'], currency: string): OrderItemRow[] {
  return items.map((item) => ({
    key: item.id,
    label: item.variantNameSnapshot ? `${item.productNameSnapshot} · ${item.variantNameSnapshot}` : item.productNameSnapshot,
    value: `x${item.quantity} · ${formatCurrency(item.lineTotal, 'es-AR', currency)}`,
  }));
}
