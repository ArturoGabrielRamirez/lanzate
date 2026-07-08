'use client'

/**
 * PaymentInstructionsCard
 *
 * Shown at the top of the order tracking page for non-MercadoPago, UNPAID orders.
 * Displays the relevant payment method fields (alias, CBU, bank, QR image, etc.)
 * with copy-to-clipboard buttons and a native Web Share button on mobile.
 */

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { Copy, Share2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/shadcn/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card'
import { Separator } from '@/features/shadcn/components/ui/separator'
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
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t('title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Label / method name */}
        {paymentMethod.label && (
          <p className="text-sm font-medium">{paymentMethod.label}</p>
        )}

        {/* Fallback description for methods without transfer details (e.g. CARD, CASH) */}
        {!paymentMethod.alias && !paymentMethod.cbu && !paymentMethod.aliasMp && !paymentMethod.qrImageUrl && (
          <p className="text-sm text-muted-foreground">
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
            <span className="text-muted-foreground">{t('bank')}: </span>
            <span className="font-medium">{paymentMethod.bank}</span>
          </div>
        )}

        {/* Account holder */}
        {paymentMethod.accountHolder && (
          <div className="text-sm">
            <span className="text-muted-foreground">{t('accountHolder')}: </span>
            <span className="font-medium">{paymentMethod.accountHolder}</span>
          </div>
        )}

        {/* CBU with copy button */}
        {paymentMethod.cbu && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <span className="text-muted-foreground">CBU: </span>
              <span className="font-mono font-medium break-all">{paymentMethod.cbu}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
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
              <span className="text-muted-foreground">{t('alias')}: </span>
              <span className="font-mono font-medium">{paymentMethod.alias}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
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
              <span className="text-muted-foreground">Alias MP: </span>
              <span className="font-mono font-medium">{paymentMethod.aliasMp}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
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
            <Separator />
            <div className="flex justify-center">
              <Image
                src={paymentMethod.qrImageUrl}
                alt="QR de pago"
                width={200}
                height={200}
                className="rounded-lg border"
              />
            </div>
          </>
        )}

        {/* Share button — shown only on platforms that support Web Share API */}
        {canShare && (
          <>
            <Separator />
            <Button
              variant="outline"
              size="sm"
              className="w-full"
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
