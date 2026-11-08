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

import { Button } from '@/features/shadcn/components/ui/button'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { StorefrontAuthLink } from '@/features/storefront/components/storefront-auth-link'
import type { CheckoutAccountRequiredProps } from '@/features/storefront/types/checkout.types'

export function CheckoutAccountRequired({ subdomain }: CheckoutAccountRequiredProps) {
  const t = useTranslations('storefront.checkout.accountRequired')
  const returnPath = `/s/${subdomain}/checkout`

  return (
    <Card
      style={{ backgroundColor: 'var(--sf-bg)', borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}
    >
      <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
        <UserRound
          className="h-10 w-10"
          style={{ color: 'color-mix(in srgb, var(--sf-text) 35%, transparent)' }}
        />
        <p className="text-lg font-semibold" style={{ color: 'var(--sf-text)' }}>
          {t('title')}
        </p>
        <p className="max-w-sm text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
          {t('description')}
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Button
            asChild
            className="text-white"
            style={{ backgroundColor: 'var(--sf-primary)', borderRadius: 'var(--sf-radius)' }}
          >
            <StorefrontAuthLink page="login" returnPath={returnPath}>{t('login')}</StorefrontAuthLink>
          </Button>
          <Button asChild variant="outline" style={{ borderRadius: 'var(--sf-radius)' }}>
            <StorefrontAuthLink page="signup" returnPath={returnPath}>{t('signup')}</StorefrontAuthLink>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
