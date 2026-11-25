/**
 * Withdrawal Page (right of withdrawal / "Botón de arrepentimiento")
 *
 * Public server component, no auth: the Disposición 954/2025 forbids asking the
 * buyer for an account or any other step. Shows the form first and, below, the
 * buyer's right and how to use it. `?order=` prefills the order number (the
 * tracking page links here with it). Cards are the global BaseCard, dressed
 * with the store's colors like the checkout steps.
 */

import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card/base-card'
import { Container } from '@/features/global/components/container'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'
import { EMAIL_SUPPORT } from '@/features/global/constants/email.constants'
import { getStorePublicDataAction } from '@/features/stores/actions'
import { WithdrawalRequestForm } from '@/features/withdrawal-requests/components/withdrawal-request-form'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.withdrawal' })
  return { title: t('meta.title') }
}

const MUTED_COLOR = 'color-mix(in srgb, var(--sf-text) 70%, transparent)'
// The card sets the text color the field labels inherit: without it they take the app's own (white in dark mode)
const CARD_STYLE = {
  backgroundColor: 'var(--sf-bg)',
  borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
  color: 'var(--sf-text)',
}

export default async function WithdrawalPage({
  params,
  searchParams,
}: {
  params: Promise<{ subdomain: string }>
  searchParams: Promise<{ order?: string }>
}) {
  const { subdomain } = await params
  const { order } = await searchParams
  const t = await getTranslations('storefront.withdrawal')

  const storeResult = await getStorePublicDataAction(subdomain)
  if (storeResult.hasError || !storeResult.payload) notFound()
  const storeName = storeResult.payload.store.name

  const cardTitle = (text: string) => <span style={{ color: 'var(--sf-text)' }}>{text}</span>

  return (
    <Container innerClassName="py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <Title as="h1" size="lg" className="border-none pb-0" style={{ color: 'var(--sf-text)' }}>
            {t('page.title')}
          </Title>
          <Text className="mt-1" style={{ color: MUTED_COLOR }}>
            {t('page.subtitle', { name: storeName })}
          </Text>
        </div>

        <BaseCard padding="none" rounded="xl" style={CARD_STYLE}>
          <BaseCardHeader title={cardTitle(t('form.title'))} />
          <BaseCardContent className="pt-0">
            <WithdrawalRequestForm subdomain={subdomain} storeName={storeName} initialOrderReference={order} />
          </BaseCardContent>
        </BaseCard>

        <BaseCard padding="none" rounded="xl" style={CARD_STYLE}>
          <BaseCardHeader title={cardTitle(t('right.title'))} />
          <BaseCardContent className="pt-0">
            <Text style={{ color: MUTED_COLOR }}>{t('right.body', { name: storeName })}</Text>
          </BaseCardContent>
        </BaseCard>

        <BaseCard padding="none" rounded="xl" style={CARD_STYLE}>
          <BaseCardHeader title={cardTitle(t('how.title'))} />
          <BaseCardContent className="pt-0">
            <ol className="list-decimal space-y-1 pl-5 text-sm" style={{ color: MUTED_COLOR }}>
              <li>{t('how.step1')}</li>
              <li>{t('how.step2')}</li>
              <li>{t('how.step3')}</li>
              <li>{t('how.step4')}</li>
            </ol>
          </BaseCardContent>
        </BaseCard>

        <BaseCard padding="none" rounded="xl" style={CARD_STYLE}>
          <BaseCardHeader title={cardTitle(t('returns.title'))} />
          <BaseCardContent className="pt-0">
            <Text style={{ color: MUTED_COLOR }}>{t('returns.body')}</Text>
          </BaseCardContent>
        </BaseCard>

        <BaseCard padding="none" rounded="xl" style={CARD_STYLE}>
          <BaseCardHeader title={cardTitle(t('exceptions.title'))} />
          <BaseCardContent className="pt-0">
            <ul className="list-disc space-y-1 pl-5 text-sm" style={{ color: MUTED_COLOR }}>
              <li>{t('exceptions.item1')}</li>
              <li>{t('exceptions.item2')}</li>
              <li>{t('exceptions.item3')}</li>
            </ul>
          </BaseCardContent>
        </BaseCard>

        <BaseCard padding="none" rounded="xl" style={CARD_STYLE}>
          <BaseCardHeader title={cardTitle(t('responsibility.title'))} />
          <BaseCardContent className="space-y-2 pt-0">
            <Text style={{ color: MUTED_COLOR }}>{t('responsibility.body', { name: storeName })}</Text>
            <Text style={{ color: MUTED_COLOR }}>{t('responsibility.noReply', { email: EMAIL_SUPPORT })}</Text>
          </BaseCardContent>
        </BaseCard>
      </div>
    </Container>
  )
}
