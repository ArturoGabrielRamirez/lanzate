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
    case 'rejected':
    default:
      return 'FAILED'
  }
}
