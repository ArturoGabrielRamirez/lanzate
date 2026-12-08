/**
 * Buyer Profile Page — Storefront
 *
 * Protected route: only accessible to authenticated buyers.
 * Unauthenticated users are redirected to the app's login page (on the root
 * domain when browsing a store subdomain) with a redirect param
 * so they land back here after signing in.
 *
 * Two-column layout once there's room (full container width, not a
 * narrow centered column):
 * - Sidebar: the buyer's "membership card" with THIS store — identity,
 *   platform-wide social stats (followers/following/likes/member since),
 *   and the actions list (my orders, public profile, account settings).
 * - Main: the buyer's order history with THIS store.
 *
 * Scoped to this store's storefront — not the merchant/admin profile
 * settings surface, which lives at (private)/profile/account and is one
 * of the actions linked from the sidebar.
 *
 * Inherits the storefront shell layout (header, footer, theme CSS variables)
 * from app/[locale]/s/[subdomain]/layout.tsx.
 */

import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getUserBySupabaseId } from '@/features/auth/data'
import { StorefrontMembershipCard } from '@/features/storefront/components/storefront-membership-card'
import { StorefrontOrderSummary } from '@/features/storefront/components/storefront-order-summary'
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { getBuyerStoreOrdersSummaryData } from '@/features/storefront/orders/data/get-buyer-store-orders-summary.data'
import type { ProfilePageParams } from '@/features/storefront/types/storefront.types'
import { getStorefrontLoginUrlForRequest } from '@/features/storefront/utils/get-request-origin'
import { getStorePublicDataAction } from '@/features/stores/actions'
import { getPublicProfileData } from '@/features/user-profile/data'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({ params }: ProfilePageParams) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.profile' })
  return { title: t('pageTitle') }
}

export default async function StorefrontProfilePage({ params }: ProfilePageParams) {
  const { subdomain, locale } = await params
  const t = await getTranslations('storefront.profile')

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(await getStorefrontLoginUrlForRequest(locale, `/s/${subdomain}/profile`))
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

  const displayName = dbUser.displayName || dbUser.username
  const memberSince = new Date(dbUser.createdAt).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
  })

  // ── Platform-wide social stats (same counts shown on /u/[username]) ────────
  const publicProfileResult = await getPublicProfileData(dbUser.username)
  const socialCounts = publicProfileResult
    ? {
        followerCount: publicProfileResult.user._count.followedBy,
        followingCount: publicProfileResult.user._count.following,
        likeCount: publicProfileResult.user._count.productLikes + publicProfileResult.user._count.storeLikes,
      }
    : { followerCount: 0, followingCount: 0, likeCount: 0 }

  // ── Order relationship with this store ──────────────────────────────────────
  const summary = await getBuyerStoreOrdersSummaryData(dbUser.id, store.id)

  return (
    <StorefrontContainer innerClassName="py-8">
      <div className="space-y-6">
        <div>
          <StorefrontTitle as="h1" size="lg">
            {t('title')}
          </StorefrontTitle>
          <StorefrontText
            className="mt-1" muted
          >
            {t('subtitle', { name: store.name })}
          </StorefrontText>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,380px)_1fr] gap-6 lg:gap-8">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <StorefrontMembershipCard
              displayName={displayName}
              username={dbUser.username}
              avatarUrl={dbUser.avatarUrl}
              memberSince={memberSince}
              subdomain={subdomain}
              {...socialCounts}
            />
          </div>

          <StorefrontOrderSummary summary={summary} subdomain={subdomain} storeName={store.name} />
        </div>
      </div>
    </StorefrontContainer>
  )
}
