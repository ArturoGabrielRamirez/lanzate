'use client'

/**
 * Withdrawal Request Confirmation
 *
 * Shown after a request is registered: the code big with a copy button, and
 * where the email went. The code is always on screen, even when the email
 * failed, since it is the buyer's proof.
 */

import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { BaseCard, BaseCardContent } from '@/features/global/components/base-card/base-card'
import { Button } from '@/features/global/components/button/button'
import { CopyButton } from '@/features/global/components/button/copy-button'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'
import type { WithdrawalRequestConfirmationProps } from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { Link } from '@/i18n/navigation'

export function WithdrawalRequestConfirmation({ code, storeName, customerEmail, emailSent, subdomain }: WithdrawalRequestConfirmationProps) {
  const t = useTranslations('storefront.withdrawal.confirmation')
  const mutedColor = 'color-mix(in srgb, var(--sf-text) 65%, transparent)'

  return (
    <div className="space-y-4 text-center" role="status">
      <Check className="mx-auto h-10 w-10" style={{ color: 'var(--sf-primary)' }} aria-hidden="true" />
      <Title as="h2" size="md" className="border-none pb-0" style={{ color: 'var(--sf-text)' }}>
        {t('title')}
      </Title>

      {/* The card's own background is the app's (dark in dark mode): it must take the store's, or the code vanishes */}
      <BaseCard
        padding="none"
        rounded="md"
        style={{
          backgroundColor: 'var(--sf-bg)',
          borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
          color: 'var(--sf-text)',
        }}
      >
        <BaseCardContent className="space-y-1 py-4">
          <Text className="text-xs uppercase tracking-wide" style={{ color: mutedColor }}>
            {t('codeLabel')}
          </Text>
          <div className="flex items-center justify-center gap-2">
            <Text className="select-all font-mono text-3xl font-bold tracking-widest" style={{ color: 'var(--sf-text)' }}>
              {code}
            </Text>
            {/* Outline and the store's text color: the default ghost takes the app's foreground and fades on the store's background */}
            <CopyButton value={code} variant="outline" className="text-[var(--sf-text)]" aria-label={t('copyCode')} toastMessage={t('copied')} />
          </div>
        </BaseCardContent>
      </BaseCard>

      <Text style={{ color: mutedColor }}>{t('keepCode')}</Text>
      <Text style={{ color: mutedColor }}>{emailSent ? t('emailSent', { email: customerEmail }) : t('emailNotSent')}</Text>
      <Text style={{ color: mutedColor }}>{t('next', { name: storeName })}</Text>

      <Button asChild>
        <Link href={`/s/${subdomain}`}>{t('backToStore')}</Link>
      </Button>
    </div>
  )
}
