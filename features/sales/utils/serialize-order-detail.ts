import type { OrderDetail } from '@/features/sales/data/get-order-detail.data';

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
    items: order.items.map((item) => ({
      ...item,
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
    })),
    events: order.events.map((event) => ({
      ...event,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

export type SerializedOrderDetail = ReturnType<typeof serializeOrderDetail>;
