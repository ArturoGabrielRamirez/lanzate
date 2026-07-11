/**
 * Claim Anonymous Orders Page
 *
 * Protected route shown immediately after email verification when the
 * auth callback detects unclaimed anonymous orders for the user's email.
 *
 * Flow:
 * 1. Server-side session check — redirect to login if not authenticated
 * 2. Read `searchParams.count` to show the number of claimable orders
 * 3. Render a single CTA button "Vincular mis pedidos"
 * 4. CTA calls claimAnonymousOrdersAction which claims all orders and
 *    redirects to the dashboard
 *
 * Uses the base [locale] layout — no storefront shell.
 */

import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { Container } from '@/features/global/components/container'
import { createClient } from '@/lib/supabase/server'

import { ClaimOrdersButton } from './claim-orders-button'

type ClaimPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ count?: string; redirect?: string }>
}

export async function generateMetadata() {
  return { title: 'Vincular pedidos anteriores', robots: { index: false, follow: false } }
}

export default async function ClaimOrdersPage({ params, searchParams }: ClaimPageProps) {
  await params // ensure locale is available (consumed by layout)

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { count: countParam, redirect: redirectParam } = await searchParams
  const count = parseInt(countParam ?? '0', 10)
  const displayCount = isNaN(count) || count <= 0 ? 0 : count
  const redirectTo = redirectParam?.startsWith('/') ? redirectParam : undefined

  return (
    <Container innerClassName="flex min-h-[60vh] flex-col items-center justify-center py-12">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Pedidos anteriores encontrados</h1>
          {displayCount > 0 ? (
            <p className="text-muted-foreground">
              Tenés{' '}
              <span className="font-semibold text-foreground">
                {displayCount} {displayCount === 1 ? 'pedido anterior' : 'pedidos anteriores'}
              </span>{' '}
              con este email. ¿Querés vincularlos a tu cuenta?
            </p>
          ) : (
            <p className="text-muted-foreground">
              Encontramos pedidos anteriores asociados a tu email.
            </p>
          )}
        </div>

        <ClaimOrdersButton redirectTo={redirectTo} />

        <p className="text-xs text-muted-foreground">
          Si no querés vincularlos ahora, podés ir al{' '}
          <a href="/dashboard" className="underline hover:text-foreground">
            panel de control
          </a>
          .
        </p>
      </div>
    </Container>
  )
}
