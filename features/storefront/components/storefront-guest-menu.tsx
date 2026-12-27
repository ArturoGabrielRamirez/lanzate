'use client'

/**
 * StorefrontGuestMenu
 *
 * Client island for the signed-out account control in the storefront header
 * (wide screens). Same round button as StorefrontAccountMenu, opening a
 * dropdown with a single "Log in" item (the app's login page, coming back to
 * this store page via StorefrontAuthLink).
 */

import { LogIn, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontDropdownMenu, StorefrontDropdownMenuContent, StorefrontDropdownMenuItem, StorefrontDropdownMenuTrigger } from '@/features/storefront/components/ui/storefront-dropdown-menu'

export function StorefrontGuestMenu() {
  const t = useTranslations('storefront.header.accountMenu')

  return (
    <StorefrontDropdownMenu>
      <StorefrontDropdownMenuTrigger asChild>
        <StorefrontButton
          type="button"
          size="icon"
          aria-label={t('title')}
          className="overflow-hidden rounded-full font-bold"
        >
          <UserRound className="h-4 w-4" />
        </StorefrontButton>
      </StorefrontDropdownMenuTrigger>
      <StorefrontDropdownMenuContent align="end" className="w-48">
        <StorefrontDropdownMenuItem asChild>
          <StorefrontAuthLink page="login" className="cursor-pointer">
            <LogIn className="h-4 w-4" />
            {t('login')}
          </StorefrontAuthLink>
        </StorefrontDropdownMenuItem>
      </StorefrontDropdownMenuContent>
    </StorefrontDropdownMenu>
  )
}
