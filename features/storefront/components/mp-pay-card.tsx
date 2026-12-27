'use client'

/**
 * MpPayCard
 *
 * "Pagar con Mercado Pago" on the order page (block 2, M26): shown while the
 * order is open, has a balance due and the buyer chose Mercado Pago — e.g.
 * they closed Mercado Pago before paying, or the link expired. The buyer pays
 * on Mercado Pago itself; no card is typed here.
 *
 * On wide screens it can also show the same link as a QR, to pay from the
 * phone's Mercado Pago app (same as the POS QR).
 */

import { QrCode } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import QRCode from 'qrcode'
import { useState, useTransition } from 'react'

import { formatNumber } from '@/features/global/utils/format-currency'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent, StorefrontCardHeader, StorefrontCardTitle } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { getStorefrontMpPaymentLinkAction } from '@/features/storefront/orders/actions/get-storefront-mp-payment-link.action'
import type { MpPayCardProps } from '@/features/storefront/types/tracking.types'

export function MpPayCard({ orderId, subdomain, balanceDue, currency }: MpPayCardProps) {
  const t = useTranslations('storefront.orderTracking.mercadoPago')
  const tGlobal = useTranslations()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)

  function requestLink(onLink: (initPoint: string) => Promise<void> | void) {
    startTransition(async () => {
      setError(null)
      const result = await getStorefrontMpPaymentLinkAction({ orderId, subdomain })
      if (result.hasError || !result.payload) {
        setError(translateMessageKey(result.message, tGlobal, t('linkError')))
        return
      }
      await onLink(result.payload.initPoint)
    })
  }

  const handlePay = () => requestLink((initPoint) => window.location.assign(initPoint))
  const handleShowQr = () =>
    requestLink(async (initPoint) => setQrDataUrl(await QRCode.toDataURL(initPoint, { width: 220, margin: 1 })))

  return (
    <StorefrontCard>
      <StorefrontCardHeader className="pb-3">
        <StorefrontCardTitle className="text-base">
          {t('title')}
        </StorefrontCardTitle>
      </StorefrontCardHeader>
      <StorefrontCardContent className="space-y-3">
        <StorefrontText size="xs" muted className="text-sm">
          {t('description', { amount: `${currency} $${formatNumber(balanceDue, { minimumFractionDigits: 2 })}` })}
        </StorefrontText>

        <StorefrontButton
          size="lg"
          className="w-full"
          onClick={handlePay}
          disabled={isPending}
        >
          {isPending ? t('loading') : t('payButton')}
        </StorefrontButton>

        <div className="hidden lg:block">
          {qrDataUrl ? (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Image src={qrDataUrl} alt={t('qrAlt')} width={220} height={220} unoptimized />
              <StorefrontText size="xs" muted className="text-xs text-center">
                {t('qrHint')}
              </StorefrontText>
            </div>
          ) : (
            <StorefrontButton
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={handleShowQr}
              disabled={isPending}
            >
              <QrCode className="mr-1.5 h-4 w-4" />
              {t('qrButton')}
            </StorefrontButton>
          )}
        </div>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </StorefrontCardContent>
    </StorefrontCard>
  )
}
