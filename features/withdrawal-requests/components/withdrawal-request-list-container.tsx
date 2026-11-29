'use client'

/**
 * Withdrawal Request List Container
 *
 * The list the store sees under Pedidos > Arrepentimientos: the table and, as its last child, the
 * paginator (this container holds the total the server fetched). The scope switch and the
 * orders / withdrawals switch are the page's toolbar (WithdrawalRequestsToolbar). The server
 * reads the scope and the page from the URL and sends the effective page.
 */

import { Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { EmptyState } from '@/features/global/components/empty-state/empty-state'
import { IndustrialTableShell } from '@/features/global/components/industrial-table'
import { WithdrawalRequestColumnHeader } from '@/features/withdrawal-requests/components/withdrawal-request-column-header'
import { WithdrawalRequestRow } from '@/features/withdrawal-requests/components/withdrawal-request-row'
import { WithdrawalRequestsFooter } from '@/features/withdrawal-requests/components/withdrawal-requests-footer'
import type { WithdrawalListContainerProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

export function WithdrawalRequestListContainer({ requests, total, page, pageSize, scope, subdomain }: WithdrawalListContainerProps) {
  const t = useTranslations('orders.withdrawals')

  return (
    <div className="flex w-full grow flex-col gap-4">
      <div className="flex flex-1 flex-col gap-1.5">
        {requests.length === 0 ? (
          <EmptyState
            icon={<Undo2 className="h-4 w-4" />}
            title={t('empty.title')}
            description={scope === 'all' ? t('empty.description') : t('empty.filtered')}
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

      {/* The footer (paginator) is the last child: this container holds the total the server fetched */}
      <WithdrawalRequestsFooter total={total} page={page} pageSize={pageSize} />
    </div>
  )
}
