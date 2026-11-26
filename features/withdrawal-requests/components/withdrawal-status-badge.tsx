'use client'

import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import type { WithdrawalStatusBadgeProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

import type { WithdrawalRequestStatus } from '@prisma/client'

const STATUS_VARIANT: Record<WithdrawalRequestStatus, 'info' | 'warning' | 'success' | 'muted'> = {
  RECEIVED: 'info',
  IN_PROGRESS: 'warning',
  RESOLVED: 'success',
  REJECTED: 'muted',
}

/** The state of a withdrawal request, as a badge. */
export function WithdrawalStatusBadge({ status }: WithdrawalStatusBadgeProps) {
  const t = useTranslations('orders.withdrawals.status')
  return (
    <Badge size="sm" variant={STATUS_VARIANT[status]}>
      {t(status)}
    </Badge>
  )
}
