'use client'

import { useTranslations } from 'next-intl'
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs'
import { useTransition } from 'react'

import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar'
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group'
import { WITHDRAWAL_LIST_SCOPES } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import type { WithdrawalRequestsToolbarProps } from '@/features/withdrawal-requests/types/withdrawal-requests-list.types'

/**
 * The toolbar slot of the withdrawal requests page (ListToolbar): the scope switch (all, with an
 * order found, without one) at the left and, at the end, the same Orders / Withdrawals switch as
 * the orders list. The scope lives in the URL (nuqs) and the server re-reads on each change; a
 * change goes back to the first page.
 */
export function WithdrawalRequestsToolbar({ viewToggle }: WithdrawalRequestsToolbarProps) {
  const t = useTranslations('orders.withdrawals')
  const [, startTransition] = useTransition()
  const [params, setParams] = useQueryStates(
    {
      scope: parseAsStringLiteral(WITHDRAWAL_LIST_SCOPES).withDefault('all'),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false },
  )

  function handleScopeChange(scope: (typeof WITHDRAWAL_LIST_SCOPES)[number]) {
    startTransition(() => {
      void setParams({ scope, page: 1 })
    })
  }

  return (
    <ListToolbar
      filters={
        <ToggleGroup
          size="field"
          fullWidth="mobile"
          aria-label={t('scope.ariaLabel')}
          options={WITHDRAWAL_LIST_SCOPES.map((value) => ({ value, label: t(`scope.${value}`) }))}
          value={params.scope}
          onValueChange={handleScopeChange}
        />
      }
      trailing={viewToggle}
    />
  )
}
