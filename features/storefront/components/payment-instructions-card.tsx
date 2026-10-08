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

import { Button } from '@/features/shadcn/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card'
import { Separator } from '@/features/shadcn/components/ui/separator'
import type { PaymentInstructionsCardProps } from '@/features/storefront/types/tracking.types'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }
const sfBorder = { borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }
const sfOutlineButton = {
  color: 'var(--sf-text)',
  borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
}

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
    <Card
      style={{
        backgroundColor: 'color-mix(in srgb, var(--sf-primary) 5%, var(--sf-bg))',
        borderColor: 'color-mix(in srgb, var(--sf-primary) 40%, transparent)',
      }}
    >
      <CardHeader className="pb-3">
        <CardTitle className="text-base" style={{ color: 'var(--sf-text)' }}>
          {t('title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Label / method name */}
        {paymentMethod.label && (
          <p className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
            {paymentMethod.label}
          </p>
        )}

        {/* Fallback description for methods without transfer details (e.g. CARD, CASH) */}
        {!paymentMethod.alias && !paymentMethod.cbu && !paymentMethod.aliasMp && !paymentMethod.qrImageUrl && (
          <p className="text-sm" style={sfMutedText}>
            {paymentMethod.type === 'CASH'
              ? t('cashDescription')
              : paymentMethod.type === 'CARD'
              ? t('cardDescription')
              : t('inPersonDescription')}
          </p>
        )}

        {/* Bank */}
        {paymentMethod.bank && (
          <div className="text-sm">
            <span style={sfMutedText}>{t('bank')}: </span>
            <span className="font-medium" style={{ color: 'var(--sf-text)' }}>{paymentMethod.bank}</span>
          </div>
        )}

        {/* Account holder */}
        {paymentMethod.accountHolder && (
          <div className="text-sm">
            <span style={sfMutedText}>{t('accountHolder')}: </span>
            <span className="font-medium" style={{ color: 'var(--sf-text)' }}>{paymentMethod.accountHolder}</span>
          </div>
        )}

        {/* CBU with copy button */}
        {paymentMethod.cbu && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span style={sfMutedText}>CBU: </span>
              <span className="font-mono font-medium break-all" style={{ color: 'var(--sf-text)' }}>
                {paymentMethod.cbu}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              style={sfOutlineButton}
              onClick={() => handleCopy(paymentMethod.cbu!, 'cbu')}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copiedField === 'cbu' ? t('copied') : t('copyCbu')}
            </Button>
          </div>
        )}

        {/* Alias with copy button */}
        {paymentMethod.alias && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span style={sfMutedText}>{t('alias')}: </span>
              <span className="font-mono font-medium" style={{ color: 'var(--sf-text)' }}>
                {paymentMethod.alias}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              style={sfOutlineButton}
              onClick={() => handleCopy(paymentMethod.alias!, 'alias')}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copiedField === 'alias' ? t('copied') : t('copyAlias')}
            </Button>
          </div>
        )}

        {/* MercadoPago alias */}
        {paymentMethod.aliasMp && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span style={sfMutedText}>Alias MP: </span>
              <span className="font-mono font-medium" style={{ color: 'var(--sf-text)' }}>
                {paymentMethod.aliasMp}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              style={sfOutlineButton}
              onClick={() => handleCopy(paymentMethod.aliasMp!, 'aliasMp')}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copiedField === 'aliasMp' ? t('copied') : t('copyAlias')}
            </Button>
          </div>
        )}

        {/* QR image */}
        {paymentMethod.qrImageUrl && (
          <>
            <Separator style={sfBorder} />
            <div className="flex justify-center">
              <Image
                src={paymentMethod.qrImageUrl}
                alt={t('qrAlt')}
                width={200}
                height={200}
                className="rounded-lg border"
                style={sfBorder}
              />
            </div>
          </>
        )}

        {/* Share button — shown only on platforms that support Web Share API */}
        {canShare && (
          <>
            <Separator style={sfBorder} />
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              style={sfOutlineButton}
              onClick={() => void handleShare()}
            >
              <Share2 className="mr-2 h-4 w-4" />
              {t('share')}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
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
