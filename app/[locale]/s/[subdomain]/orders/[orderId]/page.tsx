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

import { Container } from '@/features/global/components/container'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { OrderTrackingClient } from '@/features/storefront/components/order-tracking-client'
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
      <Container innerClassName="py-8">
        <Card style={{ backgroundColor: 'var(--sf-bg)', borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}>
          <CardContent className="py-12 text-center">
            <p className="text-lg font-semibold" style={{ color: 'var(--sf-text)' }}>
              {t('notFound.title')}
            </p>
            <Text
              className="mt-2"
              style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
            >
              {t('notFound.description')}
            </Text>
          </CardContent>
        </Card>
      </Container>
    )
  }

  const storeName = (!storeResult.hasError && storeResult.payload?.store.name) || subdomain

  return (
    <Container innerClassName="py-8">
      <div className="space-y-6">
        <div>
          <Title as="h1" size="lg" className="border-none pb-0" style={{ color: 'var(--sf-text)' }}>
            {t('pageHeader.title', { num: String(result.payload.saleNumber).padStart(4, '0') })}
          </Title>
          <Text
            className="mt-1"
            style={{ color: 'color-mix(in srgb, var(--sf-text) 65%, transparent)' }}
          >
            {t('pageHeader.subtitle', { name: storeName })}
          </Text>
        </div>

        <OrderTrackingClient
          initialData={result.payload}
          subdomain={subdomain}
          mpReturn={{ status: mp ?? null, paymentId: payment_id ?? collection_id ?? null }}
        />
      </div>
    </Container>
  )
}
