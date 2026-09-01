/**
 * Global My Orders Page
 *
 * Cross-store order history for the authenticated buyer. Lists all orders
 * across all stores where the user is the owner.
 *
 * Flow:
 * 1. Auth check — redirect to /login if not authenticated
 * 2. Read ?claimed=N param and validate it is a positive integer
 * 3. Fetch all cross-store orders via getGlobalBuyerOrdersAction
 * 4. Render ClaimedOrdersBanner (when claimed > 0) + order list or empty state
 *
 * Uses the base [locale] layout (no storefront shell).
 */

import { Package } from 'lucide-react'
import { redirect } from 'next/navigation'

import { getGlobalBuyerOrdersAction } from '@/features/auth/actions/get-global-buyer-orders.action'
import { ClaimedOrdersBanner } from '@/features/auth/components/claimed-orders-banner'
import type { GlobalMyOrdersPageProps } from '@/features/auth/types'
import type { GlobalBuyerOrder } from '@/features/auth/types'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { Container } from '@/features/global/components/container/container'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata() {
  return { title: 'Mis pedidos' }
}

export default async function GlobalMyOrdersPage({ params, searchParams }: GlobalMyOrdersPageProps) {
  const { locale } = await params

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/${locale}/login?redirect=/my-orders`)
  }

  // ── Parse ?claimed param ───────────────────────────────────────────────────
  const { claimed: claimedParam } = await searchParams
  const claimedRaw = parseInt(claimedParam ?? '0', 10)
  const claimedCount = Number.isFinite(claimedRaw) && claimedRaw > 0 ? claimedRaw : 0

  // ── Fetch orders ───────────────────────────────────────────────────────────
  const result = await getGlobalBuyerOrdersAction()

  return (
    <Container innerClassName="py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Page heading */}
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Mis pedidos</h1>
          <p className="text-sm text-muted-foreground">
            Historial de tus pedidos en todas las tiendas
          </p>
        </div>

        {/* Post-claim success banner */}
        {claimedCount > 0 && <ClaimedOrdersBanner claimedCount={claimedCount} />}

        {/* Order list section */}
        <section id="orders-list">
          {result.hasError ? (
            <ErrorState />
          ) : !result.payload || result.payload.length === 0 ? (
            <EmptyState />
          ) : (
            <OrderList orders={result.payload} />
          )}
        </section>
      </div>
    </Container>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Package className="mb-4 h-12 w-12 text-muted-foreground" />
      <h3 className="mb-2 text-lg font-medium">Todavía no realizaste ningún pedido</h3>
      <p className="text-sm text-muted-foreground">
        Cuando realices tu primer pedido aparecerá aquí.
      </p>
    </div>
  )
}

function ErrorState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Package className="mb-4 h-12 w-12 text-muted-foreground" />
      <h3 className="mb-2 text-lg font-medium">Error al cargar pedidos</h3>
      <p className="text-sm text-muted-foreground">
        Hubo un error al cargar tus pedidos. Por favor, intentá nuevamente más tarde.
      </p>
    </div>
  )
}

function OrderList({ orders }: { orders: GlobalBuyerOrder[] }) {
  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <GlobalBuyerOrderCard key={order.id} order={order} />
      ))}
    </div>
  )
}

function GlobalBuyerOrderCard({ order }: { order: GlobalBuyerOrder }) {
  const orderNumber = order.saleNumber.toString().padStart(4, '0')

  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const formattedTotal = `${order.currency} $${order.total.toFixed(2)}`

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Pedido #{orderNumber}</span>
            </div>
            <p className="text-sm text-muted-foreground">{order.store.name}</p>
            <p className="text-xs text-muted-foreground">{order.branch.name}</p>
            <p className="text-sm font-medium">{formattedTotal}</p>
            <p className="text-xs text-muted-foreground">{formattedDate}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
