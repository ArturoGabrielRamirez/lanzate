'use client'

import { useTranslations } from 'next-intl'

import { StatusBadge } from '@/features/global/components/status-badge/status-badge'
import { WITHDRAWAL_STATUS_TONE } from '@/features/withdrawal-requests/constants/withdrawal-status-tone.constants'
import type { WithdrawalStatusBadgeProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

/** The state of a withdrawal request, as a StatusBadge with its short label. */
export function WithdrawalStatusBadge({ status }: WithdrawalStatusBadgeProps) {
  const t = useTranslations('orders.withdrawals.status')
  return <StatusBadge tone={WITHDRAWAL_STATUS_TONE[status]}>{t(status)}</StatusBadge>
}
