/**
 * My Orders Page — Storefront
 *
 * Protected route: only accessible to authenticated buyers.
 * Unauthenticated users are redirected to the app's login page (on the root
 * domain when browsing a store subdomain) with a redirect param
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
import { BuyerOrdersContainer } from '@/features/storefront/components/buyer-orders-container'
import { StorefrontClaimOrdersPanel } from '@/features/storefront/components/storefront-claim-orders-panel'
import { StorefrontClaimedOrdersBanner } from '@/features/storefront/components/storefront-claimed-orders-banner'
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { getClaimableOrdersByEmailData } from '@/features/storefront/orders/data/get-claimable-orders-by-email.data'
import type { MyOrdersPageParams } from '@/features/storefront/types/buyer-orders.types'
import { getStorefrontLoginUrlForRequest } from '@/features/storefront/utils/get-request-origin'
import { getStorePublicDataAction } from '@/features/stores/actions'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({ params }: MyOrdersPageParams) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront' })
  return { title: t('myOrders.pageTitle') }
}

export default async function MyOrdersPage({ params, searchParams }: MyOrdersPageParams) {
  const { subdomain, locale } = await params
  const { claimed: claimedParam } = (await searchParams) ?? {}
  const t = await getTranslations('storefront.myOrders')

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(await getStorefrontLoginUrlForRequest(locale, `/s/${subdomain}/my-orders`))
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
    // Signed in but no DB row: the login would hand the session straight back to this page (loop)
    redirect(`/${locale}/s/${subdomain}`)
  }

  // ── Claimable guest orders (same email, still unlinked, this store) ────────
  const claimableOrders = await getClaimableOrdersByEmailData(dbUser!.email, store.id)

  const claimedRaw = parseInt(claimedParam ?? '0', 10)
  const claimedCount = Number.isFinite(claimedRaw) && claimedRaw > 0 ? claimedRaw : 0

  return (
    <StorefrontContainer innerClassName="py-8">
      <div className="space-y-6">
        <div>
          <StorefrontTitle as="h1" size="lg">
            {t('pageTitle')}
          </StorefrontTitle>
          <StorefrontText
            className="mt-1" muted
          >
            {t('subtitle', { name: store.name })}
          </StorefrontText>
        </div>

        {claimedCount > 0 && <StorefrontClaimedOrdersBanner claimedCount={claimedCount} />}

        {claimableOrders.length > 0 && (
          <StorefrontClaimOrdersPanel orders={claimableOrders} subdomain={subdomain} />
        )}

        <BuyerOrdersContainer
          storeId={store.id}
          subdomain={subdomain}
        />
      </div>
    </StorefrontContainer>
  )
}
