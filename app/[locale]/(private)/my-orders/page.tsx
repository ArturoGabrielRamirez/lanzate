import { Package } from 'lucide-react'
import { redirect } from 'next/navigation'

import { getGlobalBuyerOrdersAction } from '@/features/auth/actions/get-global-buyer-orders.action'
import { MY_ORDERS_DEFAULT_PAGE_SIZE } from '@/features/auth/constants'
import { ClaimedOrdersBanner } from '@/features/auth/components/claimed-orders-banner'
import { GlobalBuyerOrderCard } from '@/features/auth/components/global-buyer-order-card'
import { MyOrdersPaginator } from '@/features/auth/components/my-orders-paginator'
import type { GlobalMyOrdersPageProps } from '@/features/auth/types'
import { Container } from '@/features/global/components/container/container'
import { createClient } from '@/lib/supabase/server'


export async function generateMetadata() {
  return { title: 'Mis pedidos' }
}

export default async function GlobalMyOrdersPage({ params, searchParams }: GlobalMyOrdersPageProps) {
  const { locale } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/${locale}/login?redirect=/my-orders`)
  }

  const { claimed: claimedParam, page: pageParam, pageSize: pageSizeParam } = await searchParams

  const claimedRaw = parseInt(claimedParam ?? '0', 10)
  const claimedCount = Number.isFinite(claimedRaw) && claimedRaw > 0 ? claimedRaw : 0

  const pageRaw = parseInt(pageParam ?? '1', 10)
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1

  const pageSizeRaw = parseInt(pageSizeParam ?? String(MY_ORDERS_DEFAULT_PAGE_SIZE), 10)
  const pageSize = [5, 10, 20, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : MY_ORDERS_DEFAULT_PAGE_SIZE

  const result = await getGlobalBuyerOrdersAction(page, pageSize)

  const meta = user.user_metadata as Record<string, string> | undefined
  const displayName = meta?.full_name ?? meta?.name ?? user.email ?? 'Vos'
  const initial = displayName.charAt(0).toUpperCase()
  const total = result.payload?.total ?? 0

  return (
    <Container innerClassName="py-6 md:py-10">
      <div className="mx-auto max-w-4xl space-y-6">

        {/* ── Page header ──────────────────────────────────────────────── */}
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold tracking-tight">Mis pedidos</h1>
            <p className="truncate text-sm text-muted-foreground">
              {displayName}
              {user.email && displayName !== user.email && <> · {user.email}</>}
            </p>
          </div>
          {total > 0 && (
            <span className="shrink-0 text-sm text-muted-foreground">
              {total} pedido{total !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* ── Post-claim banner ─────────────────────────────────────────── */}
        {claimedCount > 0 && <ClaimedOrdersBanner claimedCount={claimedCount} />}

        {/* ── Order list ───────────────────────────────────────────────── */}
        <section id="orders-list">
          {result.hasError ? (
            <ErrorState />
          ) : !result.payload || result.payload.orders.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-4">
              {/* Column headers — desktop only */}
              <div className="grid grid-cols-[2fr_1fr_1fr] px-4 text-xs font-medium uppercase tracking-wide text-muted-foreground max-md:hidden">
                <span>Pedido</span>
                <span className="text-center">Estado</span>
                <span>Fecha</span>
              </div>

              {/* Rows */}
              <div className="flex flex-col gap-1.5">
                {result.payload.orders.map((order, index) => (
                  <GlobalBuyerOrderCard
                    key={order.id}
                    order={order}
                    isNew={claimedCount > 0 && index < claimedCount}
                    isFirst={index === 0 && claimedCount > 0}
                  />
                ))}
              </div>

              <MyOrdersPaginator
                currentPage={page}
                pageSize={pageSize}
                totalItems={total}
              />
            </div>
          )}
        </section>

      </div>
    </Container>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
      <Package className="mb-4 h-10 w-10 text-muted-foreground/40" />
      <p className="text-sm font-medium">Todavía no realizaste ningún pedido</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Cuando realices tu primer pedido aparecerá aquí.
      </p>
    </div>
  )
}

function ErrorState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
      <Package className="mb-4 h-10 w-10 text-muted-foreground/40" />
      <p className="text-sm font-medium">Error al cargar pedidos</p>
      <p className="mt-1 text-xs text-muted-foreground">Intentá recargar la página.</p>
    </div>
  )
}
