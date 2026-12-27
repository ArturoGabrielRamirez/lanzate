/**
 * Order Tracking Page
 *
 * Publicly accessible server component — no auth required.
 * The orderId in the URL is sufficient to view order details.
 *
 * Fetches initial order data server-side for fast first render, then
 * passes it to OrderTrackingClient which polls for live updates.
 */

import { getTranslations } from 'next-intl/server'

import { OrderTrackingClient } from '@/features/storefront/components/order-tracking-client'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { getStorefrontOrderTrackingAction } from '@/features/storefront/orders/actions/get-storefront-order-tracking.action'
import type { OrderTrackingPageParams, OrderTrackingPageSearchParams } from '@/features/storefront/types/tracking.types'
import { getStorePublicDataAction } from '@/features/stores/actions'

export async function generateMetadata({
  params,
}: {
  params: Promise<OrderTrackingPageParams>
}) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.orderTracking' })
  return { title: t('orderSummary.title') }
}

export default async function OrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<OrderTrackingPageParams>
  searchParams: Promise<OrderTrackingPageSearchParams>
}) {
  const { orderId, subdomain } = await params
  // Mercado Pago's back_urls add these when the buyer comes back (block 2)
  const { mp, payment_id, collection_id } = await searchParams
  const t = await getTranslations('storefront.orderTracking')

  const [result, storeResult] = await Promise.all([
    getStorefrontOrderTrackingAction({ orderId, subdomain }),
    getStorePublicDataAction(subdomain),
  ])

  if (result.hasError || !result.payload) {
    return (
      <StorefrontContainer innerClassName="py-8">
        <StorefrontCard>
          <StorefrontCardContent className="py-12 text-center">
            <StorefrontText size="lg">
              {t('notFound.title')}
            </StorefrontText>
            <StorefrontText
              className="mt-2" muted
            >
              {t('notFound.description')}
            </StorefrontText>
          </StorefrontCardContent>
        </StorefrontCard>
      </StorefrontContainer>
    )
  }

  const storeName = (!storeResult.hasError && storeResult.payload?.store.name) || subdomain

  return (
    <StorefrontContainer innerClassName="py-8">
      <div className="space-y-6">
        <div>
          <StorefrontTitle as="h1" size="lg">
            {t('pageHeader.title', { num: String(result.payload.saleNumber).padStart(4, '0') })}
          </StorefrontTitle>
          <StorefrontText
            className="mt-1" muted
          >
            {t('pageHeader.subtitle', { name: storeName })}
          </StorefrontText>
        </div>

        <OrderTrackingClient
          initialData={result.payload}
          subdomain={subdomain}
          mpReturn={{ status: mp ?? null, paymentId: payment_id ?? collection_id ?? null }}
        />
      </div>
    </StorefrontContainer>
  )
}
