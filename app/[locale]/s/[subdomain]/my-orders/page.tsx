/**
 * My Orders Page — Storefront
 *
 * Protected route: only accessible to authenticated buyers.
 * Unauthenticated users are redirected to /login with a redirect param
 * so they land back here after signing in.
 *
 * Shows a paginated list of orders placed by the current user in this
 * specific store (filtered by both userId AND storeId).
 *
 * Inherits the storefront shell layout (header, footer, theme CSS variables)
 * from app/[locale]/s/[subdomain]/layout.tsx.
 */

import { redirect } from 'next/navigation'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getUserBySupabaseId } from '@/features/auth/data'
import { Container } from '@/features/global/components/container'
import { BuyerOrdersContainer } from '@/features/storefront/components/buyer-orders-container'
import type { MyOrdersPageParams } from '@/features/storefront/types/buyer-orders.types'
import { getStorePublicDataAction } from '@/features/stores/actions'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({ params }: MyOrdersPageParams) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront' })
  return { title: t('myOrders.pageTitle') }
}

export default async function MyOrdersPage({ params }: MyOrdersPageParams) {
  const { subdomain } = await params

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?redirect=/s/${subdomain}/my-orders`)
  }

  // ── Resolve store ─────────────────────────────────────────────────────────
  const storeResult = await getStorePublicDataAction(subdomain)
  if (storeResult.hasError || !storeResult.payload) {
    notFound()
  }
  const { store } = storeResult.payload

  // ── Resolve DB user ───────────────────────────────────────────────────────
  let dbUser
  try {
    dbUser = await getUserBySupabaseId(user.id)
  } catch {
    redirect(`/login?redirect=/s/${subdomain}/my-orders`)
  }

  return (
    <Container innerClassName="py-8">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Mis pedidos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Historial de pedidos realizados en {store.name}
          </p>
        </div>
        <BuyerOrdersContainer
          userId={dbUser!.id}
          storeId={store.id}
          subdomain={subdomain}
        />
      </div>
    </Container>
  )
}
