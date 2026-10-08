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
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import { OrderTrackingClient } from '@/features/storefront/components/order-tracking-client'
import { getStorefrontOrderTrackingAction } from '@/features/storefront/orders/actions/get-storefront-order-tracking.action'
import type { OrderTrackingPageParams } from '@/features/storefront/types/tracking.types'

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
}: {
  params: Promise<OrderTrackingPageParams>
}) {
  const { orderId, subdomain } = await params
  const t = await getTranslations('storefront.orderTracking')

  const result = await getStorefrontOrderTrackingAction({ orderId })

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

  return (
    <Container innerClassName="py-8">
      <OrderTrackingClient initialData={result.payload} subdomain={subdomain} />
    </Container>
  )
}
