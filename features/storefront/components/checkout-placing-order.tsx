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

import { BaseCard, BaseCardContent } from '@/features/global/components/base-card/base-card'
import { Spinner } from '@/features/global/components/spinner/spinner'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'

export function CheckoutPlacingOrder() {
  const t = useTranslations('storefront.checkout')

  return (
    <>
      <Title as="h1" size="lg" className="mb-6 border-none pb-0" style={{ color: 'var(--sf-text)' }}>
        {t('pageTitle')}
      </Title>
      <BaseCard
        padding="none"
        rounded="xl"
        style={{
          backgroundColor: 'var(--sf-bg)',
          borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
          color: 'var(--sf-text)',
        }}
      >
        <BaseCardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <Spinner size="lg" label={t('placingOrder.title')} />
          <Text className="text-lg font-semibold" style={{ color: 'var(--sf-text)' }}>
            {t('placingOrder.title')}
          </Text>
          <Text className="max-w-sm text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 70%, transparent)' }}>
            {t('placingOrder.description')}
          </Text>
        </BaseCardContent>
      </BaseCard>
    </>
  )
}
