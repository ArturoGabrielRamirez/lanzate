'use client'

/**
 * StorefrontAccountMenu
 *
 * Client island for the authenticated account icon in the storefront header.
 * Clicking the avatar opens a dropdown with the buyer's own destinations
 * (My orders, Profile, Log out) instead of jumping straight to My orders.
 *
 * Auth state (avatarUrl/accountInitial) is resolved server-side in
 * StorefrontHeader and passed down as props — this component only handles
 * the interactive menu.
 */

import { LogOut, Package, User as UserIcon, UserRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useTransition } from 'react'

import { handleStoreLogoutAction } from '@/features/auth/actions'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontDropdownMenu, StorefrontDropdownMenuContent, StorefrontDropdownMenuItem, StorefrontDropdownMenuSeparator, StorefrontDropdownMenuTrigger } from '@/features/storefront/components/ui/storefront-dropdown-menu'
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link'
import type { StorefrontAccountMenuProps } from '@/features/storefront/types/storefront.types'

export function StorefrontAccountMenu({
  subdomain,
  avatarUrl,
  accountInitial,
}: StorefrontAccountMenuProps) {
  const t = useTranslations('storefront.header.accountMenu')
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleLogout() {
    startTransition(async () => {
      await handleStoreLogoutAction()
      router.push(`/s/${subdomain}`)
      router.refresh()
    })
  }

  return (
    <StorefrontDropdownMenu>
      <StorefrontDropdownMenuTrigger asChild>
        <StorefrontButton
          type="button"
          size="icon"
          aria-label={t('title')}
          className="overflow-hidden rounded-full font-bold"
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="object-cover w-full h-full" />
          ) : (
            accountInitial ?? <UserRound className="h-4 w-4" />
          )}
        </StorefrontButton>
      </StorefrontDropdownMenuTrigger>
      <StorefrontDropdownMenuContent align="end" className="w-48">
        <StorefrontDropdownMenuItem asChild>
          <StorefrontLink variant="plain" href={`/s/${subdomain}/my-orders`} className="cursor-pointer">
            <Package className="h-4 w-4" />
            {t('myOrders')}
          </StorefrontLink>
        </StorefrontDropdownMenuItem>
        <StorefrontDropdownMenuItem asChild>
          <StorefrontLink variant="plain" href={`/s/${subdomain}/profile`} className="cursor-pointer">
            <UserIcon className="h-4 w-4" />
            {t('profile')}
          </StorefrontLink>
        </StorefrontDropdownMenuItem>
        <StorefrontDropdownMenuSeparator />
        <StorefrontDropdownMenuItem
          variant="destructive"
          disabled={isPending}
          onClick={handleLogout}
          className="cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          {t('logout')}
        </StorefrontDropdownMenuItem>
      </StorefrontDropdownMenuContent>
    </StorefrontDropdownMenu>
  )
}
