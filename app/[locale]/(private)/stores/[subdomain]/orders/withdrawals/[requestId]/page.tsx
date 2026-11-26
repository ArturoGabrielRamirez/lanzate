import { Undo2 } from 'lucide-react'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { requireAuth } from '@/features/auth/utils'
import { ContainerInner } from '@/features/global/components/container'
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied'
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header'
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data'
import { WithdrawalRequestDetail } from '@/features/withdrawal-requests/components/withdrawal-request-detail'
import { getWithdrawalRequestDetailData } from '@/features/withdrawal-requests/data/get-withdrawal-request-detail.data'
import type { WithdrawalDetailPageProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { canManageWithdrawals } from '@/features/withdrawal-requests/utils/can-manage-withdrawals'

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('orders.withdrawals.detail')
  return { title: t('pageTitle') }
}

/**
 * Withdrawal Request Detail Page
 *
 * Same guard as the list. A request that is not in this store is `notFound()`,
 * so another store's request is never readable by its id.
 */
export default async function WithdrawalDetailPage({ params }: WithdrawalDetailPageProps) {
  const { subdomain, locale, requestId } = await params
  const { dbUser } = await requireAuth()

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id)
  if (!accessContext || accessContext.store.deletedAt) notFound()

  if (!canManageWithdrawals(accessContext)) {
    return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />
  }

  const detail = await getWithdrawalRequestDetailData(accessContext.store.id, requestId)
  if (!detail) notFound()

  const [tHeader, tList, tDetail] = await Promise.all([
    getTranslations('store.storePageHeader'),
    getTranslations('orders.withdrawals'),
    getTranslations('orders.withdrawals.detail'),
  ])
  const storeBase = `/${locale}/stores/${subdomain}`
  const title = tDetail('headerTitle', { code: detail.code })

  return (
    <ContainerInner className="flex grow flex-col gap-4">
      <StoreDetailPageHeader
        locale={locale}
        subdomain={subdomain}
        title={title}
        icon={<Undo2 className="size-4" />}
        additionalCrumbs={[
          { label: tHeader('orders'), href: `${storeBase}/orders` },
          { label: tList('pageTitle'), href: `${storeBase}/orders/withdrawals` },
          { label: detail.code },
        ]}
      />
      <WithdrawalRequestDetail detail={detail} subdomain={subdomain} />
    </ContainerInner>
  )
}
