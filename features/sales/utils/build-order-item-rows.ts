import { formatCurrency } from '@/features/global/utils/format-currency';
import type { Order, OrderItemRow } from '@/features/sales/types/order-detail.types';

/** The variant of a line: the name saved with the sale, or (older lines) the attribute values of the variant. */
function variantOf(item: Order['items'][number]): string | null {
  if (item.variantNameSnapshot) return item.variantNameSnapshot;
  const values = item.variant?.attributeValues.map((entry) => entry.attributeValue.value) ?? [];
  return values.length > 0 ? values.join(' / ') : null;
}

/** One row per line of the order, for the "Products" section of the details card. */
export function buildOrderItemRows(items: Order['items'], currency: string): OrderItemRow[] {
  return items.map((item) => ({
    key: item.id,
    name: item.productNameSnapshot,
    variant: variantOf(item),
    value: `x${item.quantity} · ${formatCurrency(item.lineTotal, 'es-AR', currency)}`,
  }));
}
