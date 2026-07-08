/**
 * Checkout Page
 *
 * Server component shell for the guest checkout flow.
 * Fetches store data (using the same cached call as the layout) to get the
 * storeId, then renders the client CheckoutForm.
 *
 * No auth required — storefront guest checkout is fully public.
 */

import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { Container } from '@/features/global/components/container'
import { CheckoutForm } from '@/features/storefront/components/checkout-form'
import { getStorePublicDataAction } from '@/features/stores/actions'
import type { CheckoutPageParams } from '@/features/storefront/types/checkout.types'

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

  return (
    <Container innerClassName="py-8">
      <CheckoutForm storeId={store.id} subdomain={subdomain} />
    </Container>
  )
}
