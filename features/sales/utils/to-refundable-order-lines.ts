import type { RefundableOrderLine } from '@/features/sales/types'

type OrderItemForRefund = {
  id: string
  productNameSnapshot: string
  quantity: number
  lineTotal: { toNumber: () => number } | number
  variantId: string | null
  fulfillment: { branchId: string }
}

/** Order items as read by getOrderForRefundData → the shape resolveRefundItems works on. */
export function toRefundableOrderLines(items: OrderItemForRefund[]): RefundableOrderLine[] {
  return items.map((item) => ({
    id: item.id,
    name: item.productNameSnapshot,
    quantity: item.quantity,
    lineTotal: typeof item.lineTotal === 'number' ? item.lineTotal : item.lineTotal.toNumber(),
    variantId: item.variantId,
    branchId: item.fulfillment.branchId,
  }))
}
