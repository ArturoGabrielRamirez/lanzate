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

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontCopyButton } from '@/features/storefront/components/ui/storefront-copy-button'
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title'
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { WithdrawalRequestConfirmationProps } from '@/features/storefront/types/withdrawal-request-ui.types'

export function WithdrawalRequestConfirmation({ code, storeName, customerEmail, emailSent, subdomain }: WithdrawalRequestConfirmationProps) {
  const t = useTranslations('storefront.withdrawal.confirmation')

  return (
    <div className="space-y-4 text-center" role="status">
      <Check className="mx-auto h-10 w-10" style={{ color: STOREFRONT_PRIMARY_COLOR }} aria-hidden="true" />
      <StorefrontTitle as="h2" size="md">
        {t('title')}
      </StorefrontTitle>

      <StorefrontCard className="gap-0 py-0">
        <StorefrontCardContent className="space-y-1 py-4">
          <StorefrontText className="text-xs uppercase tracking-wide" muted>
            {t('codeLabel')}
          </StorefrontText>
          <div className="flex items-center justify-center gap-2">
            <StorefrontText className="select-all font-mono text-3xl font-bold tracking-widest">{code}</StorefrontText>
            <StorefrontCopyButton value={code} aria-label={t('copyCode')} toastMessage={t('copied')} />
          </div>
        </StorefrontCardContent>
      </StorefrontCard>

      <StorefrontText muted>{t('keepCode')}</StorefrontText>
      <StorefrontText muted>{emailSent ? t('emailSent', { email: customerEmail }) : t('emailNotSent')}</StorefrontText>
      <StorefrontText muted>{t('next', { name: storeName })}</StorefrontText>

      <StorefrontButton asChild>
        <StorefrontLink variant="plain" href={`/s/${subdomain}`}>
          {t('backToStore')}
        </StorefrontLink>
      </StorefrontButton>
    </div>
  )
}
