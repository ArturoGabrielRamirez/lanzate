/**
 * Withdrawal Page (right of withdrawal / "Botón de arrepentimiento")
 *
 * Public server component, no auth: the Disposición 954/2025 forbids asking the
 * buyer for an account or any other step. Shows the form first and, below, the
 * buyer's right and how to use it. `?order=` prefills the order number (the
 * tracking page links here with it). Cards are the store's own StorefrontCard,
 * so the whole page follows each store's colors and radius.
 */

import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { EMAIL_SUPPORT } from '@/features/global/constants/email.constants'
import { StorefrontCard, StorefrontCardContent, StorefrontCardHeader, StorefrontCardTitle } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container'
import { StorefrontList } from '@/features/storefront/components/ui/storefront-list'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { WithdrawalRequestForm } from '@/features/storefront/components/withdrawal-request-form'
import { getStorePublicDataAction } from '@/features/stores/actions'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.withdrawal' })
  return { title: t('meta.title') }
}

function WithdrawalSection({
  title,
  children,
  contentClassName,
}: {
  title: string
  children: React.ReactNode
  contentClassName?: string
}) {
  return (
    <StorefrontCard className="gap-0 py-0">
      <StorefrontCardHeader className="px-5 py-4">
        <StorefrontCardTitle className="text-base">{title}</StorefrontCardTitle>
      </StorefrontCardHeader>
      <StorefrontCardContent className={`px-5 pb-4 ${contentClassName ?? ''}`}>{children}</StorefrontCardContent>
    </StorefrontCard>
  )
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

  return (
    <StorefrontContainer innerClassName="py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <StorefrontTitle as="h1" size="lg">
            {t('page.title')}
          </StorefrontTitle>
          <StorefrontText className="mt-1" muted>
            {t('page.subtitle', { name: storeName })}
          </StorefrontText>
        </div>

        <WithdrawalSection title={t('form.title')}>
          <WithdrawalRequestForm subdomain={subdomain} storeName={storeName} initialOrderReference={order} />
        </WithdrawalSection>

        <WithdrawalSection title={t('right.title')}>
          <StorefrontText muted>{t('right.body', { name: storeName })}</StorefrontText>
        </WithdrawalSection>

        <WithdrawalSection title={t('how.title')}>
          <StorefrontList ordered muted>
            <li>{t('how.step1')}</li>
            <li>{t('how.step2')}</li>
            <li>{t('how.step3')}</li>
            <li>{t('how.step4')}</li>
          </StorefrontList>
        </WithdrawalSection>

        <WithdrawalSection title={t('returns.title')}>
          <StorefrontText muted>{t('returns.body')}</StorefrontText>
        </WithdrawalSection>

        <WithdrawalSection title={t('exceptions.title')}>
          <StorefrontList muted>
            <li>{t('exceptions.item1')}</li>
            <li>{t('exceptions.item2')}</li>
            <li>{t('exceptions.item3')}</li>
          </StorefrontList>
        </WithdrawalSection>

        <WithdrawalSection title={t('responsibility.title')} contentClassName="space-y-2">
          <StorefrontText muted>{t('responsibility.body', { name: storeName })}</StorefrontText>
          <StorefrontText muted>{t('responsibility.noReply', { email: EMAIL_SUPPORT })}</StorefrontText>
        </WithdrawalSection>
      </div>
    </StorefrontContainer>
  )
}
