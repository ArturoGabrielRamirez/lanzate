'use client'

import { useTranslations } from 'next-intl'

import { IndustrialTableHeader } from '@/features/global/components/industrial-table'
import { WITHDRAWAL_ROW_GRID_CLASSNAME } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'

/** Column header of the withdrawal requests list; the rows and the skeleton share its grid. */
export function WithdrawalRequestColumnHeader() {
  const t = useTranslations('orders.withdrawals.columns')

  return (
    <IndustrialTableHeader
      gridClassName={WITHDRAWAL_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'request', label: t('request') },
        { key: 'order', label: t('order'), className: 'hidden xl:block' },
        { key: 'status', label: t('status') },
        { key: 'date', label: t('date') },
        { key: 'actions', label: t('actions') },
      ]}
    />
  )
}
