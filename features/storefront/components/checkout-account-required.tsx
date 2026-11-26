'use client'

/**
 * Checkout Account Required
 *
 * Shown in the checkout, instead of the form, when the store asks for an
 * account to buy (allowGuestCheckout off) and the buyer has no session. Both
 * buttons go to the app's existing login / signup page and come back to this
 * checkout (StorefrontAuthLink); the cart lives in this browser, so it is
 * still there. The server rejects a guest order anyway
 * (createStorefrontOrderService, GUEST_CHECKOUT_DISABLED).
 */

import { UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import type { CheckoutAccountRequiredProps } from '@/features/storefront/types/checkout.types'

export function CheckoutAccountRequired({ subdomain }: CheckoutAccountRequiredProps) {
  const t = useTranslations('storefront.checkout.accountRequired')
  const returnPath = `/s/${subdomain}/checkout`

  return (
    <StorefrontCard>
      <StorefrontCardContent className="flex flex-col items-center gap-3 py-16 text-center">
        <UserRound
          className="h-10 w-10"
          style={{ color: 'color-mix(in srgb, var(--sf-text) 35%, transparent)' }}
        />
        <StorefrontText size="xs" className="text-lg font-semibold">
          {t('title')}
        </StorefrontText>
        <p className="max-w-sm text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
          {t('description')}
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <StorefrontButton
            asChild
          >
            <StorefrontAuthLink page="login" returnPath={returnPath}>{t('login')}</StorefrontAuthLink>
          </StorefrontButton>
          <StorefrontButton asChild variant="outline">
            <StorefrontAuthLink page="signup" returnPath={returnPath}>{t('signup')}</StorefrontAuthLink>
          </StorefrontButton>
        </div>
      </StorefrontCardContent>
    </StorefrontCard>
  )
}
