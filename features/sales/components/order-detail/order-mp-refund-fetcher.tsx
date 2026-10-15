import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action'

import { OrderMpRefundSection } from '@/features/sales/components/order-detail/order-mp-refund-section'

interface OrderMpRefundFetcherProps {
  orderId: string
  storeId: string
  canProcessRefunds: boolean
}

export async function OrderMpRefundFetcher({ orderId, storeId, canProcessRefunds }: OrderMpRefundFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId)
  if (result.hasError || !result.payload) return null

  const order = result.payload

  // Only show for cancelled orders with a captured MP payment
  if (order.lifecycleStatus !== 'CANCELLED') return null

  const mpPayment = order.payments.find(
    (p) => p.method === 'MERCADOPAGO' && p.status === 'CAPTURED' && p.mpPaymentId,
  )
  if (!mpPayment || order.paidTotal <= 0) return null

  // Check for an existing MP API refund (created by processMpRefundService)
  const apiRefund = order.refunds.find(
    (r) => (r.metadata as Record<string, unknown> | null)?.source === 'mp_api_refund',
  )

  return (
    <OrderMpRefundSection
      orderId={orderId}
      mpPaymentId={mpPayment.mpPaymentId!}
      paidAmount={Number(order.paidTotal)}
      currency={order.currency}
      canProcessRefunds={canProcessRefunds}
      existingRefundStatus={apiRefund ? (apiRefund.status as 'SUCCEEDED' | 'FAILED') : null}
      existingRefundAt={apiRefund?.processedAt ? apiRefund.processedAt.toString() : null}
    />
  )
}
