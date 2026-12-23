/**
 * Checkout Page
 *
 * Server component shell for the checkout flow.
 * Fetches store data (using the same cached call as the layout) to get the
 * storeId, then resolves checkout settings and published T&C content
 * before rendering the client CheckoutForm.
 *
 * No auth required — checkout works for guests. When the buyer happens to
 * have an active session, `isAuthenticated` is passed down so CheckoutForm
 * creates the order already linked to their account (via
 * createStorefrontOrderAction) instead of as an anonymous guest order that
 * would need to be claimed later.
 */

import { StoreLegalDocType } from '@prisma/client'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { CheckoutForm } from '@/features/storefront/components/checkout-form'
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container'
import type { CheckoutPageParams } from '@/features/storefront/types/checkout.types'
import { getStorePublicDataAction } from '@/features/stores/actions'
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data'
import { getStoreLegalContentData } from '@/features/stores/data/get-store-legal-content.data'
import { getStoreTaxRateData } from '@/features/stores/data/get-store-tax-rate.data'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({
  params,
}: {
  params: Promise<CheckoutPageParams>
}) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.checkout' })
  return { title: t('pageTitle') }
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<CheckoutPageParams>
}) {
  const { subdomain } = await params

  const result = await getStorePublicDataAction(subdomain)

  if (result.hasError || !result.payload) {
    notFound()
  }

  const { store } = result.payload

  // Fail-safe auth check — never break the public checkout if this throws
  let isAuthenticated = false
  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    isAuthenticated = !!data.user
  } catch {
    isAuthenticated = false
  }

  // Fetch checkout settings (shipping rates) and published store T&C in parallel
  const [checkoutSettings, legalContent, taxRate] = await Promise.all([
    getCheckoutSettingsData(store.id),
    getStoreLegalContentData(store.id, StoreLegalDocType.SALES_TERMS),
    getStoreTaxRateData(store.id),
  ])

  return (
    <StorefrontContainer innerClassName="py-8">
      <CheckoutForm
        storeId={store.id}
        subdomain={subdomain}
        shippingFlatRate={checkoutSettings.shippingFlatRate}
        shippingFreeAbove={checkoutSettings.shippingFreeAbove}
        storeLegalContent={legalContent?.content ?? null}
        storeName={store.name}
        isAuthenticated={isAuthenticated}
        allowGuestCheckout={checkoutSettings.allowGuestCheckout}
        taxRate={taxRate}
        minimumOrderAmount={checkoutSettings.minimumOrderAmount}
        maximumOrderAmount={checkoutSettings.maximumOrderAmount}
        reservationMinutesMercadoPago={checkoutSettings.reservationMinutesMercadoPago}
        reservationHoursOther={checkoutSettings.reservationHoursOther}
      />
    </StorefrontContainer>
  )
}
