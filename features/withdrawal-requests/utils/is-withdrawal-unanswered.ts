import { WITHDRAWAL_UNANSWERED_HOURS } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import { HOUR_IN_MS } from '@/features/withdrawal-requests/constants/withdrawal-request.constants'

import type { WithdrawalRequestStatus } from '@prisma/client'

/** True while the request has had no answer (still RECEIVED) for more than WITHDRAWAL_UNANSWERED_HOURS. */
export function isWithdrawalUnanswered(status: WithdrawalRequestStatus, createdAt: Date, now: Date): boolean {
  if (status !== 'RECEIVED') return false
  return now.getTime() - createdAt.getTime() > WITHDRAWAL_UNANSWERED_HOURS * HOUR_IN_MS
}
