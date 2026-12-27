import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { requireAuth } from '@/features/auth/utils'
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout'
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied'
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data'
import { OrdersViewToggle } from '@/features/withdrawal-requests/components/orders-view-toggle'
import { WithdrawalRequestListContainer } from '@/features/withdrawal-requests/components/withdrawal-request-list-container'
import { WithdrawalRequestsToolbar } from '@/features/withdrawal-requests/components/withdrawal-requests-toolbar'
import { countOpenWithdrawalRequestsData } from '@/features/withdrawal-requests/data/count-open-withdrawal-requests.data'
import type { WithdrawalsPageProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { canManageWithdrawals } from '@/features/withdrawal-requests/utils/can-manage-withdrawals'
import { loadWithdrawalRequestsPage } from '@/features/withdrawal-requests/utils/load-withdrawal-requests-page'

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('orders.withdrawals')
  return { title: t('pageTitle') }
}

/**
 * Withdrawal Requests Page (Pedidos > Arrepentimientos)
 *
 * The buyers' right-of-withdrawal requests (Disposición 954/2025) of the store.
 * Guard: store access, and the owner or an employee who can update orders (the
 * same ones the new-request alert reaches). The list is always scoped to this
 * store; the scope and the page come from the URL (valid page sizes only, a stale page clamped to
 * the last one). Built on ListPageLayout: the toolbar has the scope switch and the Orders /
 * Withdrawals switch; the footer lives in the list container, which holds the total.
 */
export default async function WithdrawalsPage({ params, searchParams }: WithdrawalsPageProps) {
  const { subdomain, locale } = await params
  const resolvedSearchParams = await searchParams
  const { dbUser } = await requireAuth()

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id)
  if (!accessContext || accessContext.store.deletedAt) notFound()

  if (!canManageWithdrawals(accessContext)) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />
  }

  const storeId = accessContext.store.id
  const [loaded, openWithdrawals] = await Promise.all([
    loadWithdrawalRequestsPage(storeId, resolvedSearchParams),
    countOpenWithdrawalRequestsData(storeId),
  ])

  return (
    <ListPageLayout
      toolbar={
        <WithdrawalRequestsToolbar
          viewToggle={<OrdersViewToggle subdomain={subdomain} active="withdrawals" openWithdrawals={openWithdrawals} />}
        />
      }
    >
      <WithdrawalRequestListContainer
        requests={loaded.requests}
        total={loaded.total}
        page={loaded.page}
        pageSize={loaded.pageSize}
        scope={loaded.scope}
        subdomain={subdomain}
      />
    </ListPageLayout>
  )
}
