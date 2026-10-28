/**
 * StorefrontProfileActions
 *
 * Link list for the storefront profile page — where the buyer's identity
 * on THIS storefront connects to the rest of the platform:
 * - My orders in this store (already scoped, stays local)
 * - Public profile (/u/username) — the cross-store social identity
 * - Account settings (/profile/account) — the actual account dashboard,
 *   where this buyer's account is really configured
 *
 * Row list rather than button-cards — these are destinations, not actions
 * that complete on this page. Rendered as a section inside
 * StorefrontMembershipCard, so it carries no outer border/background of
 * its own — rows bleed edge-to-edge within the parent card via negative
 * margins that cancel its padding.
 */

import { ChevronRight, Package, Settings, UserRound } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import type { StorefrontProfileActionsProps } from '@/features/storefront/types/storefront.types'
import { Link } from '@/i18n/navigation'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }

export async function StorefrontProfileActions({ subdomain, username }: StorefrontProfileActionsProps) {
  const t = await getTranslations('storefront.profile')

  const rows = [
    { href: `/s/${subdomain}/my-orders`, label: t('viewOrders'), icon: Package },
    { href: `/u/${username}`, label: t('viewPublicProfile'), icon: UserRound },
    { href: '/profile/account', label: t('accountSettings'), icon: Settings },
  ]

  return (
    <div className="divide-y divide-[color-mix(in_srgb,var(--sf-text)_10%,transparent)]">
      {rows.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="flex items-center gap-3 -mx-5 px-5 py-3 transition-colors hover:bg-[color-mix(in_srgb,var(--sf-text)_4%,transparent)]"
        >
          <Icon className="h-4 w-4 shrink-0" style={sfMutedText} />
          <span className="flex-1 text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
            {label}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" style={sfMutedText} />
        </Link>
      ))}
    </div>
  )
}
