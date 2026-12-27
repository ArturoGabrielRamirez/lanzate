import type { StatusTone } from '@/features/global/types/status-badge.types'

import type { WithdrawalRequestStatus } from '@prisma/client'


/**
 * StatusBadge tone of each state of a withdrawal request: RECEIVED waits for a first answer
 * (warning), IN_PROGRESS is being handled (info), RESOLVED is done (success) and REJECTED is the
 * refusal of the store (danger).
 */
export const WITHDRAWAL_STATUS_TONE: Record<WithdrawalRequestStatus, StatusTone> = {
  RECEIVED: 'warning',
  IN_PROGRESS: 'info',
  RESOLVED: 'success',
  REJECTED: 'danger',
}
