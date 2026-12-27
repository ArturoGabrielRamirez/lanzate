'use client'

/**
 * Checkout Placing Order
 *
 * What the buyer sees between confirming the order and landing on its tracking
 * page (or on Mercado Pago). The cart is emptied the moment the order exists, so
 * without this the checkout would draw "your cart is empty" for a moment, or for
 * as long as the payment link takes, and a guest could think the order was lost.
 */

import { useTranslations } from 'next-intl'

import { Spinner } from '@/features/global/components/spinner/spinner'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'

export function CheckoutPlacingOrder() {
  const t = useTranslations('storefront.checkout')

  return (
    <>
      <StorefrontTitle as="h1" size="lg" className="mb-6">
        {t('pageTitle')}
      </StorefrontTitle>
      <StorefrontCard className="gap-0 py-0">
        <StorefrontCardContent className="flex flex-col items-center gap-3 px-5 py-16 text-center">
          <Spinner size="lg" label={t('placingOrder.title')} />
          <StorefrontText className="text-lg font-semibold">
            {t('placingOrder.title')}
          </StorefrontText>
          <StorefrontText className="max-w-sm text-sm" muted>
            {t('placingOrder.description')}
          </StorefrontText>
        </StorefrontCardContent>
      </StorefrontCard>
    </>
  )
}
