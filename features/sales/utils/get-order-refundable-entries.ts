import type { Order, OrderRefundableEntry } from '@/features/sales/types/order-detail.types'

/**
 * Builds the list of refundable entries from an order's payments and refunds.
 * One entry per captured payment — drives the unified OrderRefundDialog.
 */
export function getOrderRefundableEntries(order: Order): OrderRefundableEntry[] {
  if (!order) return []

  return order.payments
    .filter((p) => p.status === 'CAPTURED')
    .map((p) => {
      const apiRefund = p.refunds.find(
        (r) => (r.metadata as Record<string, unknown> | null)?.source === 'mp_api_refund',
      )
      const succeededRefund = p.refunds.find((r) => r.status === 'SUCCEEDED')

      const meta = apiRefund?.metadata as Record<string, unknown> | null
      return {
        orderPaymentId: p.id,
        method: p.method,
        amount: p.amount,
        mpPaymentId: p.mpPaymentId ?? null,
        alreadyRefunded: !!succeededRefund,
        existingRefundStatus: apiRefund ? (apiRefund.status as 'SUCCEEDED' | 'FAILED') : null,
        existingRefundAt: apiRefund?.processedAt ? String(apiRefund.processedAt) : null,
        existingMpRefundId: typeof meta?.mpRefundId === 'string' ? meta.mpRefundId : null,
      }
    })
}
