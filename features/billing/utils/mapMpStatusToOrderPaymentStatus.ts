/**
 * Maps a MercadoPago payment transaction status to our OrderPaymentTxnStatus.
 *
 * 'refunded'/'charged_back' are deliberately NOT handled here — they're not a
 * transaction-attempt outcome, they're a reversal that happens *after* a
 * payment already reached CAPTURED, and must be recorded as an OrderRefund
 * (see processMpOrderPaymentWebhookService) instead of overwriting
 * OrderPayment.status — recalculateOrderPaymentStatus sums payments that are
 * still `status: CAPTURED`, so flipping it away from CAPTURED here would
 * silently drop that payment out of "total ever paid" instead of reflecting
 * it as refunded (docs/store-delete.md #50). Callers must branch on those two
 * values before reaching this function; it throws instead of silently
 * mapping them to FAILED like it used to.
 */
export function mapMpStatusToOrderPaymentStatus(
  mpStatus: string
): 'CAPTURED' | 'AUTHORIZED' | 'PENDING' | 'CANCELLED' | 'FAILED' {
  switch (mpStatus) {
    case 'approved':
      return 'CAPTURED'
    case 'authorized':
      return 'AUTHORIZED'
    case 'pending':
    case 'in_process':
      return 'PENDING'
    case 'cancelled':
      return 'CANCELLED'
    case 'refunded':
    case 'charged_back':
      throw new Error(
        `mapMpStatusToOrderPaymentStatus: '${mpStatus}' must be handled by the caller before reaching this mapper — see processMpOrderPaymentWebhookService`
      )
    case 'rejected':
    default:
      return 'FAILED'
  }
}
