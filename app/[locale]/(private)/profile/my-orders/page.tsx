import { Package } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getGlobalBuyerOrdersAction } from '@/features/auth/actions/get-global-buyer-orders.action'
import { ClaimedOrdersBanner } from '@/features/auth/components/claimed-orders-banner'
import { GlobalBuyerOrderCard } from '@/features/auth/components/global-buyer-order-card'
import { GlobalBuyerOrdersColumnHeader } from '@/features/auth/components/global-buyer-orders-column-header'
import { MyOrdersPaginator } from '@/features/auth/components/my-orders-paginator'
import { MY_ORDERS_DEFAULT_PAGE_SIZE } from '@/features/auth/constants'
import type { GlobalMyOrdersPageProps } from '@/features/auth/types'
import { IndustrialTableShell } from '@/features/global/components/industrial-table'
import { Item } from '@/features/global/components/item/item'
import { createClient } from '@/lib/supabase/server'


export async function generateMetadata() {
  const t = await getTranslations('storefront.myOrders');
  return { title: t('pageHeading') }
}

export default async function GlobalMyOrdersPage({ params, searchParams }: GlobalMyOrdersPageProps) {
  const { locale } = await params
  const t = await getTranslations('storefront.myOrders')

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/${locale}/login?redirect=/profile/my-orders`)
  }

  const { claimed: claimedParam, page: pageParam, pageSize: pageSizeParam } = await searchParams

  const claimedRaw = parseInt(claimedParam ?? '0', 10)
  const claimedCount = Number.isFinite(claimedRaw) && claimedRaw > 0 ? claimedRaw : 0

  const pageRaw = parseInt(pageParam ?? '1', 10)
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1

  const pageSizeRaw = parseInt(pageSizeParam ?? String(MY_ORDERS_DEFAULT_PAGE_SIZE), 10)
  const pageSize = [5, 10, 20, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : MY_ORDERS_DEFAULT_PAGE_SIZE

  const result = await getGlobalBuyerOrdersAction(page, pageSize)

  //const meta = user.user_metadata as Record<string, string> | undefined
  //const displayName = meta?.full_name ?? meta?.name ?? user.email ?? 'Vos'
  //const initial = displayName.charAt(0).toUpperCase()
  const total = result.payload?.total ?? 0

  return (
    <div className="flex grow min-h-0 flex-col gap-6">
      {/* ── Post-claim banner ─────────────────────────────────────────── */}
      {claimedCount > 0 && <ClaimedOrdersBanner claimedCount={claimedCount} />}

      {/* ── Order list ───────────────────────────────────────────────── */}
      <section id="orders-list" className="flex flex-1 min-h-0 flex-col gap-4">
        <div className="flex flex-1 min-h-0 flex-col">
          {result.hasError ? (
            <ErrorState title={t('errorTitle')} body={t('errorBody')} />
          ) : !result.payload || result.payload.orders.length === 0 ? (
            <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
          ) : (
            <IndustrialTableShell>
              <GlobalBuyerOrdersColumnHeader />
              {/* Rows */}
              <div className="flex flex-col divide-y divide-border">
                {result.payload.orders.map((order, index) => (
                  <GlobalBuyerOrderCard
                    key={order.id}
                    order={order}
                    isNew={claimedCount > 0 && index < claimedCount}
                    isFirst={index === 0 && claimedCount > 0}
                  />
                ))}
              </div>
            </IndustrialTableShell>
          )}
        </div>

        <MyOrdersPaginator
          currentPage={page}
          pageSize={pageSize}
          totalItems={total}
        />
      </section>
    </div>
  )
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <Item
      className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
      variant="default"
      layout="vertical"
      icon={<Package className="h-4 w-4" />}
      iconVariant="primary"
      label={title}
      description={body}
      size="lg"
    />
  )
}

function ErrorState({ title, body }: { title: string; body: string }) {
  return (
    <Item
      className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
      variant="default"
      layout="vertical"
      icon={<Package className="h-4 w-4" />}
      iconVariant="destructive"
      label={title}
      description={body}
      size="lg"
    />
  )
}
