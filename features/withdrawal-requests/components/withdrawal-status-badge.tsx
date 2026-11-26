'use client'

import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { WITHDRAWAL_STATUS_BADGE_VARIANT } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import type { WithdrawalStatusBadgeProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

/** The state of a withdrawal request, as a badge. */
export function WithdrawalStatusBadge({ status }: WithdrawalStatusBadgeProps) {
  const t = useTranslations('orders.withdrawals.status')
  return (
    <Badge size="sm" variant={WITHDRAWAL_STATUS_BADGE_VARIANT[status]}>
      {t(status)}
    </Badge>
  )
}
