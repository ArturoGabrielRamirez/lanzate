import { DAY_IN_MS, WITHDRAWAL_WINDOW_DAYS } from '@/features/withdrawal-requests/constants/withdrawal-request.constants'

/** True when more than WITHDRAWAL_WINDOW_DAYS days passed since the reference date. No date: not late. */
export function isWithdrawalLate(referenceDate: Date | null, now: Date): boolean {
  if (!referenceDate) return false
  return now.getTime() - referenceDate.getTime() > WITHDRAWAL_WINDOW_DAYS * DAY_IN_MS
}
