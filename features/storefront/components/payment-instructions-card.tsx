'use client'

/**
 * PaymentInstructionsCard
 *
 * Shown at the top of the order tracking page for non-MercadoPago, UNPAID orders.
 * Displays the relevant payment method fields (alias, CBU, bank, QR image, etc.)
 * with copy-to-clipboard buttons and a native Web Share button on mobile.
 */

import { Copy, Share2 } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useState, useEffect } from 'react'

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent, StorefrontCardHeader, StorefrontCardTitle } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontSeparator } from '@/features/storefront/components/ui/storefront-separator'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { STOREFRONT_BORDER_STYLE, STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import type { PaymentInstructionsCardProps } from '@/features/storefront/types/tracking.types'

export function PaymentInstructionsCard({ paymentMethod }: PaymentInstructionsCardProps) {
  const t = useTranslations('storefront.orderTracking.paymentInstructions')
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [canShare, setCanShare] = useState(false)

  useEffect(() => {
    setCanShare(!!navigator.share)
  }, [])

  function handleCopy(text: string, field: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 2000)
    })
  }

  async function handleShare() {
    if (!navigator.share) return
    try {
      await navigator.share({
        title: t('title'),
        text: buildShareText(paymentMethod),
      })
    } catch {
      // User cancelled share or share failed — no action needed
    }
  }

  return (
    <StorefrontCard
      style={{
        backgroundColor: 'color-mix(in srgb, var(--sf-primary) 5%, var(--sf-bg))',
        borderColor: 'color-mix(in srgb, var(--sf-primary) 40%, transparent)',
      }}
    >
      <StorefrontCardHeader className="pb-3">
        <StorefrontCardTitle className="text-base">
          {t('title')}
        </StorefrontCardTitle>
      </StorefrontCardHeader>
      <StorefrontCardContent className="space-y-3">
        {/* Label / method name */}
        {paymentMethod.label && (
          <StorefrontText size="xs" className="text-sm font-medium">
            {paymentMethod.label}
          </StorefrontText>
        )}

        {/* Fallback description for methods without transfer details (e.g. CARD, CASH) */}
        {!paymentMethod.alias && !paymentMethod.cbu && !paymentMethod.aliasMp && !paymentMethod.qrImageUrl && (
          <StorefrontText size="xs" muted className="text-sm">
            {paymentMethod.type === 'CASH'
              ? t('cashDescription')
              : paymentMethod.type === 'CARD'
              ? t('cardDescription')
              : t('inPersonDescription')}
          </StorefrontText>
        )}

        {/* Bank */}
        {paymentMethod.bank && (
          <div className="text-sm">
            <span style={STOREFRONT_MUTED_TEXT_STYLE}>{t('bank')}: </span>
            <span className="font-medium" style={{ color: 'var(--sf-text)' }}>{paymentMethod.bank}</span>
          </div>
        )}

        {/* Account holder */}
        {paymentMethod.accountHolder && (
          <div className="text-sm">
            <span style={STOREFRONT_MUTED_TEXT_STYLE}>{t('accountHolder')}: </span>
            <span className="font-medium" style={{ color: 'var(--sf-text)' }}>{paymentMethod.accountHolder}</span>
          </div>
        )}

        {/* CBU with copy button */}
        {paymentMethod.cbu && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span style={STOREFRONT_MUTED_TEXT_STYLE}>CBU: </span>
              <span className="font-mono font-medium break-all" style={{ color: 'var(--sf-text)' }}>
                {paymentMethod.cbu}
              </span>
            </div>
            <StorefrontButton
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => handleCopy(paymentMethod.cbu!, 'cbu')}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copiedField === 'cbu' ? t('copied') : t('copyCbu')}
            </StorefrontButton>
          </div>
        )}

        {/* Alias with copy button */}
        {paymentMethod.alias && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span style={STOREFRONT_MUTED_TEXT_STYLE}>{t('alias')}: </span>
              <span className="font-mono font-medium" style={{ color: 'var(--sf-text)' }}>
                {paymentMethod.alias}
              </span>
            </div>
            <StorefrontButton
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => handleCopy(paymentMethod.alias!, 'alias')}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copiedField === 'alias' ? t('copied') : t('copyAlias')}
            </StorefrontButton>
          </div>
        )}

        {/* MercadoPago alias */}
        {paymentMethod.aliasMp && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span style={STOREFRONT_MUTED_TEXT_STYLE}>Alias MP: </span>
              <span className="font-mono font-medium" style={{ color: 'var(--sf-text)' }}>
                {paymentMethod.aliasMp}
              </span>
            </div>
            <StorefrontButton
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => handleCopy(paymentMethod.aliasMp!, 'aliasMp')}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copiedField === 'aliasMp' ? t('copied') : t('copyAlias')}
            </StorefrontButton>
          </div>
        )}

        {/* QR image */}
        {paymentMethod.qrImageUrl && (
          <>
            <StorefrontSeparator />
            <div className="flex justify-center">
              <Image
                src={paymentMethod.qrImageUrl}
                alt={t('qrAlt')}
                width={200}
                height={200}
                className="rounded-lg border"
                style={STOREFRONT_BORDER_STYLE}
              />
            </div>
          </>
        )}

        {/* Share button — shown only on platforms that support Web Share API */}
        {canShare && (
          <>
            <StorefrontSeparator />
            <StorefrontButton
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => void handleShare()}
            >
              <Share2 className="mr-2 h-4 w-4" />
              {t('share')}
            </StorefrontButton>
          </>
        )}
      </StorefrontCardContent>
    </StorefrontCard>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildShareText(pm: PaymentInstructionsCardProps['paymentMethod']): string {
  const lines: string[] = []
  if (pm.label) lines.push(pm.label)
  if (pm.bank) lines.push(`Banco: ${pm.bank}`)
  if (pm.accountHolder) lines.push(`Titular: ${pm.accountHolder}`)
  if (pm.cbu) lines.push(`CBU: ${pm.cbu}`)
  if (pm.alias) lines.push(`Alias: ${pm.alias}`)
  if (pm.aliasMp) lines.push(`Alias MP: ${pm.aliasMp}`)
  return lines.join('\n')
}
