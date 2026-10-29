import type { OrderDetail } from '@/features/sales/data/get-order-detail.data';
import { computeReturnedQuantities } from '@/features/sales/utils/compute-returned-quantities';

type RawOrder = NonNullable<OrderDetail>;

function toNum(d: unknown): number {
  if (d === null || d === undefined) return 0;
  if (typeof d === 'object' && 'toNumber' in (d as object))
    return (d as { toNumber: () => number }).toNumber();
  return Number(d);
}

export function serializeOrderDetail(order: RawOrder) {
  return {
    ...order,
    subtotal: toNum(order.subtotal),
    discountTotal: toNum(order.discountTotal),
    taxTotal: toNum(order.taxTotal),
    shippingTotal: toNum(order.shippingTotal),
    surchargeTotal: toNum(order.surchargeTotal),
    total: toNum(order.total),
    paidTotal: toNum(order.paidTotal),
    items: order.items.map(({ refundItems, inventoryMovements, ...item }) => ({
      ...item,
      /** Units already given back by refunds (audit A1). */
      returnedQuantity:
        computeReturnedQuantities(
          refundItems.map((r) => ({ orderItemId: item.id, quantity: r.quantity })),
          inventoryMovements.map((m) => ({ orderItemId: item.id, quantityDelta: m.quantityDelta })),
        ).get(item.id) ?? 0,
      unitPrice: toNum(item.unitPrice),
      price: toNum(item.price),
      lineSubtotal: toNum(item.lineSubtotal),
      lineDiscount: toNum(item.lineDiscount),
      lineTax: toNum(item.lineTax),
      lineTotal: toNum(item.lineTotal),
    })),
    payments: order.payments.map((payment) => ({
      ...payment,
      amount: toNum(payment.amount),
      surchargeAmount: toNum(payment.surchargeAmount),
      refunds: payment.refunds.map((refund) => ({
        ...refund,
        amount: toNum(refund.amount),
      })),
    })),
    refunds: order.refunds.map((refund) => ({
      ...refund,
      amount: toNum(refund.amount),
      items: refund.items.map((item) => ({ ...item, amount: toNum(item.amount) })),
    })),
    events: order.events.map((event) => ({
      ...event,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

export type SerializedOrderDetail = ReturnType<typeof serializeOrderDetail>;
