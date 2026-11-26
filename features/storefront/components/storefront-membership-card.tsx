/**
 * StorefrontMembershipCard
 *
 * The buyer's "membership card" for the storefront profile sidebar — one
 * continuous card, not a stack of separate boxes, the way a real
 * membership/loyalty card has one piece of stock printed with multiple
 * sections. The store's own accent color (--sf-primary) runs down the
 * left edge like the card's spine; everything else stays on the store's
 * neutral bg/text tokens.
 *
 * Three sections separated by hairlines:
 * - Identity: avatar, name, @handle
 * - Stats: followers / following / likes / member since — this is the
 *   buyer's platform-wide social identity, not scoped to this store
 * - Actions: my orders here, public profile, account settings
 *
 * Server component — no interactivity.
 */

import { Calendar, Heart, UserCheck, Users } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { StorefrontProfileActions } from '@/features/storefront/components/storefront-profile-actions'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { STOREFRONT_BORDER_STYLE, STOREFRONT_MUTED_TEXT_STYLE, STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontMembershipCardProps } from '@/features/storefront/types/storefront.types'

export async function StorefrontMembershipCard({
  displayName,
  username,
  avatarUrl,
  memberSince,
  followerCount,
  followingCount,
  likeCount,
  subdomain,
}: StorefrontMembershipCardProps) {
  const tStats = await getTranslations('userProfile.stats')
  const initial = displayName.charAt(0).toUpperCase()

  const stats = [
    { icon: Users, value: followerCount, label: tStats('followers') },
    { icon: UserCheck, value: followingCount, label: tStats('following') },
    { icon: Heart, value: likeCount, label: tStats('likes') },
    { icon: Calendar, value: memberSince, label: tStats('memberSince') },
  ]

  return (
    <StorefrontCard className="gap-0 border-l-4 py-0" style={{ borderLeftColor: STOREFRONT_PRIMARY_COLOR }}>
      {/* Identity */}
      <StorefrontCardContent className="flex items-center gap-3 px-5 py-5">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full text-xl font-bold text-white"
          style={!avatarUrl ? { backgroundColor: 'var(--sf-primary)' } : undefined}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            initial
          )}
        </span>
        <div className="min-w-0">
          <StorefrontText size="xs" className="truncate text-lg font-semibold">
            {displayName}
          </StorefrontText>
          <StorefrontText size="xs" muted className="truncate text-sm">@{username}</StorefrontText>
        </div>
      </StorefrontCardContent>

      {/* Stats */}
      <StorefrontCardContent className="grid grid-cols-2 gap-x-3 gap-y-4 border-t px-5 py-5" style={STOREFRONT_BORDER_STYLE}>
        {stats.map(({ icon: Icon, value, label }) => (
          <div key={label} className="flex items-center gap-2.5 min-w-0">
            <Icon className="h-4 w-4 shrink-0" style={STOREFRONT_MUTED_TEXT_STYLE} />
            <div className="min-w-0">
              <StorefrontText size="xs" className="text-sm font-semibold leading-tight truncate">
                {value}
              </StorefrontText>
              <StorefrontText size="xs" muted className="truncate text-xs leading-tight">{label}</StorefrontText>
            </div>
          </div>
        ))}
      </StorefrontCardContent>

      {/* Actions */}
      <StorefrontCardContent className="border-t px-5 py-2" style={STOREFRONT_BORDER_STYLE}>
        <StorefrontProfileActions subdomain={subdomain} username={username} />
      </StorefrontCardContent>
    </StorefrontCard>
  )
}
