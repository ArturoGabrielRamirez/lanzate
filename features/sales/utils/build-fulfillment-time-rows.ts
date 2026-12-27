import type { Translate } from '@/features/global/types/translate.types';
import type { Order, OrderTimeRow } from '@/features/sales/types/order-detail.types';

const format = (value: Date | string) =>
  new Date(value).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * The time rows of a fulfillment card. A completed pickup says when it was picked up and a delivery
 * when it was dispatched and when it arrived (digital has none). `t` is the `orders` translator.
 */
export function buildFulfillmentTimeRows(fulfillment: Order['fulfillments'][number], t: Translate): OrderTimeRow[] {
  const rows: OrderTimeRow[] = [];

  if (fulfillment.type === 'PICKUP' && fulfillment.completedAt) {
    rows.push({ key: 'completedAt', label: t('detail.pickedUpAt'), value: format(fulfillment.completedAt) });
  }

  if (fulfillment.type === 'DELIVERY') {
    if (fulfillment.startedAt) {
      rows.push({ key: 'startedAt', label: t('detail.dispatchedAt'), value: format(fulfillment.startedAt) });
    }
    if (fulfillment.completedAt) {
      rows.push({ key: 'completedAt', label: t('detail.deliveredAt'), value: format(fulfillment.completedAt) });
    }
  }

  return rows;
}
