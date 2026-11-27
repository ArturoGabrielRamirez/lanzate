'use client'

/**
 * Withdrawal Request List Container
 *
 * The list the store sees under Pedidos > Arrepentimientos: a switch for which
 * requests to show (all, with an order found, without one), the table, and the
 * paginator. The scope and the page live in the URL (nuqs) and the server
 * re-reads on each change, like the orders list.
 */

import { Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs'
import { useTransition } from 'react'

import { EmptyState } from '@/features/global/components/empty-state/empty-state'
import { IndustrialTableShell } from '@/features/global/components/industrial-table'
import { ListPagination } from '@/features/global/components/pagination/list-pagination'
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group'
import { cn } from '@/features/shadcn/utils/cn'
import { WithdrawalRequestColumnHeader } from '@/features/withdrawal-requests/components/withdrawal-request-column-header'
import { WithdrawalRequestRow } from '@/features/withdrawal-requests/components/withdrawal-request-row'
import { WITHDRAWAL_LIST_PAGE_SIZE, WITHDRAWAL_LIST_SCOPES } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import type { WithdrawalListContainerProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

export function WithdrawalRequestListContainer({ requests, total, subdomain, viewToggle }: WithdrawalListContainerProps) {
  const t = useTranslations('orders.withdrawals')
  const [isPending, startTransition] = useTransition()

  const [params, setParams] = useQueryStates(
    {
      scope: parseAsStringLiteral(WITHDRAWAL_LIST_SCOPES).withDefault('all'),
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(WITHDRAWAL_LIST_PAGE_SIZE),
    },
    { shallow: false },
  )

  const totalPages = Math.ceil(total / params.pageSize)

  function handlePageChange(page: number) {
    if (page < 1 || page > totalPages) return
    startTransition(() => {
      setParams({ page })
    })
  }

  function handleScopeChange(scope: (typeof WITHDRAWAL_LIST_SCOPES)[number]) {
    startTransition(() => {
      setParams({ scope, page: 1 })
    })
  }

  function handlePageSizeChange(size: string) {
    startTransition(() => {
      setParams({ pageSize: Number.parseInt(size, 10), page: 1 })
    })
  }

  return (
    <div className="flex w-full grow flex-col gap-4">
      <div className="flex flex-col items-start gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <ToggleGroup
          size="field"
          fullWidth="mobile"
          aria-label={t('scope.ariaLabel')}
          options={WITHDRAWAL_LIST_SCOPES.map((value) => ({ value, label: t(`scope.${value}`) }))}
          value={params.scope}
          onValueChange={handleScopeChange}
        />
        {viewToggle}
      </div>

      <div className={cn('flex flex-1 flex-col gap-1.5 transition-opacity duration-200', isPending && 'pointer-events-none opacity-60')}>
        {requests.length === 0 ? (
          <EmptyState
            icon={<Undo2 className="h-4 w-4" />}
            title={t('empty.title')}
            description={params.scope === 'all' ? t('empty.description') : t('empty.filtered')}
          />
        ) : (
          <IndustrialTableShell>
            <WithdrawalRequestColumnHeader />
            <div className="flex flex-col divide-y divide-border">
              {requests.map((request) => (
                <WithdrawalRequestRow key={request.id} request={request} subdomain={subdomain} />
              ))}
            </div>
          </IndustrialTableShell>
        )}
      </div>

      <ListPagination
        currentPage={params.page}
        pageSize={params.pageSize}
        totalItems={total}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  )
}
