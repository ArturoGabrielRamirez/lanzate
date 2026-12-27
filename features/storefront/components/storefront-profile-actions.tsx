/**
 * StorefrontProfileActions
 *
 * Link list for the storefront profile page — where the buyer's identity
 * on THIS storefront connects to the rest of the platform:
 * - My orders in this store (already scoped, stays local)
 * - Public profile (/u/username) — the cross-store social identity
 * - Account settings (/profile/account) — the actual account dashboard,
 *   where this buyer's account is really configured
 * The last two live on the app's root domain (buildRootAppUrl).
 *
 * Row list rather than button-cards — these are destinations, not actions
 * that complete on this page. Rendered as a section inside
 * StorefrontMembershipCard, so it carries no outer border/background of
 * its own — rows bleed edge-to-edge within the parent card via negative
 * margins that cancel its padding.
 */

import { ChevronRight, Package, Settings, UserRound } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'

import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontProfileActionsProps } from '@/features/storefront/types/storefront.types'
import { getRequestOrigin } from '@/features/storefront/utils/get-request-origin'
import { buildRootAppUrl } from '@/features/storefront/utils/storefront-auth-url'

export async function StorefrontProfileActions({ subdomain, username }: StorefrontProfileActionsProps) {
  const [t, locale, origin] = await Promise.all([getTranslations('storefront.profile'), getLocale(), getRequestOrigin()])

  // The public profile and the account settings are pages of the app, not of
  // the store: from a store subdomain the proxy would rewrite them to the store
  // (a 404), so they point at the root domain there
  const rootHref = (path: string) => buildRootAppUrl(`/${locale}${path}`, origin)
  const rows = [
    { href: `/s/${subdomain}/my-orders`, label: t('viewOrders'), icon: Package, external: false },
    { href: rootHref(`/u/${username}`), label: t('viewPublicProfile'), icon: UserRound, external: true },
    { href: rootHref('/profile/account'), label: t('accountSettings'), icon: Settings, external: true },
  ]
  const rowClassName = 'flex items-center gap-3 -mx-5 px-5 py-3 transition-colors hover:bg-[color-mix(in_srgb,var(--sf-text)_4%,transparent)]'

  return (
    <div className="divide-y divide-[color-mix(in_srgb,var(--sf-text)_10%,transparent)]">
      {rows.map(({ href, label, icon: Icon, external }) => {
        const content = (
          <>
            <Icon className="h-4 w-4 shrink-0" style={STOREFRONT_MUTED_TEXT_STYLE} />
            <span className="flex-1 text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
              {label}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" style={STOREFRONT_MUTED_TEXT_STYLE} />
          </>
        )
        // Already locale-prefixed, maybe on another host: a plain <a>
        return (
          <StorefrontLink key={label} variant="plain" external={external} href={href} className={rowClassName}>
            {content}
          </StorefrontLink>
        )
      })}
    </div>
  )
}
