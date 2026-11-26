import type { WithdrawalLinkKind } from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { isOrderEmailMatch } from '@/features/withdrawal-requests/utils/is-order-email-match'

/** VERIFIED when the linked order carries the buyer's email, EMAIL_MISMATCH when it is linked but has another, NONE without an order. */
export function getWithdrawalLinkKind(orderId: string | null, orderEmail: string | null, requestEmail: string): WithdrawalLinkKind {
  if (!orderId) return 'NONE'
  return isOrderEmailMatch(orderEmail, requestEmail) ? 'VERIFIED' : 'EMAIL_MISMATCH'
}
