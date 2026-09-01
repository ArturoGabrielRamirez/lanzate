/**
 * Claim Anonymous Orders Page
 *
 * Protected route shown immediately after email verification when the
 * auth callback detects unclaimed anonymous orders for the user's email.
 *
 * Flow:
 * 1. Server-side session check — redirect to login if not authenticated
 * 2. Server-side fetch of real claimable orders by email + userId=null
 * 3. If the list is empty, redirect immediately to /my-orders (nothing to claim)
 * 4. Render ClaimOrdersPanel with the fetched order list for user to choose
 *
 * Uses the base [locale] layout — no storefront shell.
 */

import { redirect } from 'next/navigation'

import type { ClaimPageProps } from '@/features/auth/types'
import { ClaimOrdersPanel } from '@/features/auth/components/claim-orders-panel'
import { Container } from '@/features/global/components/container/container'
import { getClaimableOrdersByEmailData } from '@/features/storefront/orders/data/get-claimable-orders-by-email.data'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata() {
  return { title: 'Vincular pedidos anteriores', robots: { index: false, follow: false } }
}

export default async function ClaimOrdersPage({ params }: ClaimPageProps) {
  const { locale } = await params

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/${locale}/login`)
  }

  // ── Server-side fetch of real claimable orders ─────────────────────────────
  const orders = await getClaimableOrdersByEmailData(user.email ?? '')

  // If no claimable orders exist, skip the claim UI entirely
  if (orders.length === 0) {
    redirect(`/${locale}/my-orders`)
  }

  const orderWord = orders.length === 1 ? 'pedido anterior' : 'pedidos anteriores'

  return (
    <Container innerClassName="py-8">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Pedidos anteriores encontrados</h1>
          <p className="text-muted-foreground">
            Tenés{' '}
            <span className="font-semibold text-foreground">
              {orders.length} {orderWord}
            </span>{' '}
            asociados a este email. ¿Querés vincularlos a tu cuenta?
          </p>
        </div>

        <ClaimOrdersPanel orders={orders} locale={locale} />
      </div>
    </Container>
  )
}
