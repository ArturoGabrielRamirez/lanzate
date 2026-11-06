import type { Order, OrderRefundableEntry } from '@/features/sales/types/order-detail.types'

const round2 = (value: number) => Math.round(value * 100) / 100

/**
 * Builds the list of refundable entries from an order's payments and refunds.
 * One entry per captured payment — drives the unified OrderRefundDialog.
 *
 * A payment can be refunded in parts (A1-MP): what's left of it is its amount
 * minus its SUCCEEDED refunds and a MercadoPago refund still PENDING, the same
 * sum processMpRefundService checks.
 */
export function getOrderRefundableEntries(order: Order): OrderRefundableEntry[] {
  if (!order) return []

  return order.payments
    .filter((p) => p.status === 'CAPTURED')
    .map((p) => {
      const taken = p.refunds
        .filter((r) => r.status === 'SUCCEEDED' || r.status === 'PENDING')
        .reduce((sum, r) => sum + r.amount, 0)
      const pending = p.refunds.find((r) => r.status === 'PENDING')
      const remainingAmount = Math.max(0, round2(p.amount - taken))

      return {
        orderPaymentId: p.id,
        method: p.method,
        amount: p.amount,
        mpPaymentId: p.mpPaymentId ?? null,
        remainingAmount,
        alreadyRefunded: remainingAmount <= 0,
        pendingRefundAmount: pending ? pending.amount : null,
      }
    })
}
