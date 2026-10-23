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

import { BaseCard, BaseCardContent } from '@/features/global/components/base-card/base-card'
import { StorefrontProfileActions } from '@/features/storefront/components/storefront-profile-actions'
import type { StorefrontMembershipCardProps } from '@/features/storefront/types/storefront.types'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }
const sfHairline = { borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }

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
    <BaseCard
      style={{
        backgroundColor: 'var(--sf-bg)',
        borderRadius: 'var(--sf-radius)',
        borderTopColor: sfHairline.borderColor,
        borderRightColor: sfHairline.borderColor,
        borderBottomColor: sfHairline.borderColor,
        borderLeftWidth: '4px',
        borderLeftColor: 'var(--sf-primary)',
      }}
    >
      {/* Identity */}
      <BaseCardContent className="flex items-center gap-3 py-5">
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
          <p className="truncate text-lg font-semibold" style={{ color: 'var(--sf-text)' }}>
            {displayName}
          </p>
          <p className="truncate text-sm" style={sfMutedText}>@{username}</p>
        </div>
      </BaseCardContent>

      {/* Stats */}
      <BaseCardContent className="grid grid-cols-2 gap-y-4 gap-x-3 py-5 border-t" style={sfHairline}>
        {stats.map(({ icon: Icon, value, label }) => (
          <div key={label} className="flex items-center gap-2.5 min-w-0">
            <Icon className="h-4 w-4 shrink-0" style={sfMutedText} />
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight truncate" style={{ color: 'var(--sf-text)' }}>
                {value}
              </p>
              <p className="truncate text-xs leading-tight" style={sfMutedText}>{label}</p>
            </div>
          </div>
        ))}
      </BaseCardContent>

      {/* Actions */}
      <BaseCardContent className="py-2 border-t" style={sfHairline}>
        <StorefrontProfileActions subdomain={subdomain} username={username} />
      </BaseCardContent>
    </BaseCard>
  )
}
