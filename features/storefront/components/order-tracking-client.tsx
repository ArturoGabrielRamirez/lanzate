'use client'

/**
 * OrderTrackingClient
 *
 * Client component that wraps the order tracking page with live polling.
 * - Polls getStorefrontOrderTrackingAction every 30 seconds
 * - Stops polling when lifecycleStatus is COMPLETED or CANCELLED
 * - Shows "Updated X seconds ago" counter with a "Refresh" button
 * - Renders PaymentInstructionsCard, OrderSummarySection, OrderStatusTimeline
 * - Renders PostCheckoutBanner for guest orders with an email (canClaimAccount),
 *   inviting the buyer to create an account
 */

import { RefreshCw, CheckCircle2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import { WhatsAppIcon } from '@/features/global/components/icons/whatsapp-icon'
import { formatNumber } from '@/features/global/utils/format-currency'
import { MpPayCard } from '@/features/storefront/components/mp-pay-card'
import { OrderDownloadsSection } from '@/features/storefront/components/order-downloads-section'
import { OrderStatusTimeline } from '@/features/storefront/components/order-status-timeline'
import { PaymentInstructionsCard } from '@/features/storefront/components/payment-instructions-card'
import { PostCheckoutBanner } from '@/features/storefront/components/post-checkout-banner'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent, StorefrontCardHeader, StorefrontCardTitle } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontSkeleton } from '@/features/storefront/components/ui/storefront-skeleton'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { STOREFRONT_BORDER_STYLE, STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import { confirmStorefrontMpReturnAction } from '@/features/storefront/orders/actions/confirm-storefront-mp-return.action'
import { getStorefrontOrderTrackingAction } from '@/features/storefront/orders/actions/get-storefront-order-tracking.action'
import type { MpReturnNotice, OrderTrackingClientProps, OrderTrackingData } from '@/features/storefront/types/tracking.types'

const TERMINAL_STATUSES = new Set(['COMPLETED', 'CANCELLED'])
const POLL_INTERVAL_MS = 30_000

const MP_PROCESSING_STATUSES = new Set(['pending', 'in_process', 'authorized'])

function noticeForStatus(mpStatus: string | null, backUrl: string | null): MpReturnNotice | null {
  if (mpStatus === 'approved') return 'approved'
  if (mpStatus && MP_PROCESSING_STATUSES.has(mpStatus)) return 'processing'
  if (mpStatus) return 'failed'
  if (backUrl === 'pending') return 'processing'
  if (backUrl === 'failure') return 'failed'
  return null
}

export function OrderTrackingClient({ initialData, subdomain, mpReturn }: OrderTrackingClientProps) {
  const t = useTranslations('storefront.orderTracking')
  const locale = useLocale()
  const [data, setData] = useState<OrderTrackingData>(initialData)
  // Back from Mercado Pago: until the server checked the payment, only the
  // back_url (never its `status` param) says what to tell the buyer
  const [mpNotice, setMpNotice] = useState<MpReturnNotice | null>(() =>
    mpReturn?.paymentId ? null : noticeForStatus(null, mpReturn?.status ?? null),
  )
  const mpReturnCheckedRef = useRef(false)
  const [secondsAgo, setSecondsAgo] = useState(0)
  const [isPolling, startPollingTransition] = useTransition()

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const secondsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isTerminal = TERMINAL_STATUSES.has(data.lifecycleStatus)

  // Format elapsed seconds into a compact human-readable string
  function formatElapsed(secs: number): string {
    if (secs < 60) return `${secs}s`
    const mins = Math.floor(secs / 60)
    if (mins < 60) return `${mins}m`
    const hrs = Math.floor(mins / 60)
    const remMins = mins % 60
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`
  }

  // ── Poll function ───────────────────────────────────────────────────────
  const poll = useCallback(() => {
    startPollingTransition(async () => {
      const result = await getStorefrontOrderTrackingAction({ orderId: data.orderId, subdomain })
      if (!result.hasError && result.payload) {
        setData(result.payload)
        setSecondsAgo(0)
      }
    })
  }, [data.orderId, subdomain])

  // ── Back from Mercado Pago: check that payment on the server, once ───────
  useEffect(() => {
    const paymentId = mpReturn?.paymentId
    if (!paymentId || mpReturnCheckedRef.current) return
    mpReturnCheckedRef.current = true
    void (async () => {
      const result = await confirmStorefrontMpReturnAction({ orderId: initialData.orderId, subdomain, paymentId })
      setMpNotice(result.hasError || !result.payload ? noticeForStatus(null, mpReturn?.status ?? null) : noticeForStatus(result.payload.mpStatus, null))
      poll()
    })()
  }, [mpReturn, initialData.orderId, subdomain, poll])

  // ── 30-second poll interval ─────────────────────────────────────────────
  useEffect(() => {
    if (isTerminal) return

    pollIntervalRef.current = setInterval(poll, POLL_INTERVAL_MS)
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current)
    }
  }, [poll, isTerminal])

  // ── "Updated X ago" counter — stops when order is terminal ────────────
  useEffect(() => {
    if (isTerminal) {
      if (secondsIntervalRef.current) clearInterval(secondsIntervalRef.current)
      return
    }
    secondsIntervalRef.current = setInterval(() => {
      setSecondsAgo((s) => s + 1)
    }, 1000)
    return () => {
      if (secondsIntervalRef.current) clearInterval(secondsIntervalRef.current)
    }
  }, [isTerminal])

  // ── Manual refresh ──────────────────────────────────────────────────────
  function handleRefresh() {
    poll()
    // Reset the automatic poll timer so it doesn't fire right after manual refresh
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
    }
    if (!isTerminal) {
      pollIntervalRef.current = setInterval(poll, POLL_INTERVAL_MS)
    }
  }

  const shouldShowPaymentInstructions =
    data.paymentStatus === 'UNPAID' &&
    data.paymentMethod !== null &&
    data.paymentMethod.type !== 'MERCADOPAGO'

  const whatsappUrl = data.branchPhone
    ? (() => {
        const phone = data.branchPhone.replace(/\D/g, '')
        const orderNum = String(data.saleNumber).padStart(4, '0')
        const itemsList = data.items
          .map((i) => `• ${i.productName} x${i.quantity}`)
          .join('\n')
        const fulfillmentLabel =
          data.fulfillmentType === 'PICKUP'
            ? `${t('fulfillment.pickup')} — ${data.branchName}`
            : data.fulfillmentType === 'DELIVERY'
            ? t('fulfillment.delivery')
            : null
        const lines = [
          t('contact.whatsappGreeting', { orderNumber: orderNum }),
          itemsList,
          `${t('contact.whatsappTotal')}: ${data.currency} $${formatNumber(data.total, { minimumFractionDigits: 2 })}`,
          fulfillmentLabel,
        ]
          .filter(Boolean)
          .join('\n')
        return `https://wa.me/${phone}?text=${encodeURIComponent(lines)}`
      })()
    : null

  function getStatusLabel(): string {
    const time = formatElapsed(secondsAgo)
    if (data.lifecycleStatus === 'COMPLETED') return t('status.completedAgo', { time })
    if (data.expiredUnpaid) return t('status.expiredUnpaidAgo', { time })
    if (data.lifecycleStatus === 'CANCELLED') return t('status.cancelledAgo', { time })
    if (data.lifecycleStatus === 'REFUNDED') return t('status.refundedAgo', { time })
    return t('status.updatedAgo', { time })
  }

  return (
    <div className="space-y-6">
      {/* ── Post-checkout banner — shown only for anonymous orders with an email ── */}
      {data.canClaimAccount && (
        <PostCheckoutBanner orderId={data.orderId} subdomain={subdomain} />
      )}

      {/* ── Status bar ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <span
          className="text-xs"
          style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
        >
          {isPolling ? t('status.refreshing') : getStatusLabel()}
        </span>
        {!isTerminal && (
          <StorefrontButton
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isPolling}
          >
            <RefreshCw className={`mr-1 h-3 w-3 ${isPolling ? 'animate-spin' : ''}`} />
            {t('status.refresh')}
          </StorefrontButton>
        )}
      </div>

      {/* ── Content (order summary + payment) on the left, status
          timeline on the right — same asymmetric two-column pattern as the
          checkout form/summary layout. No `items-start` here: the timeline
          column's wrapper needs to stretch to the row's full height so the
          sticky timeline has room to stay pinned while the content column
          scrolls past. ── */}
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* ── Back from Mercado Pago ─────────────────────────── */}
          {mpNotice && (
            <div
              role="status"
              className={`rounded-lg border p-3 text-sm ${
                mpNotice === 'approved'
                  ? 'border-green-500/40 bg-green-500/5 text-green-700 dark:text-green-400'
                  : mpNotice === 'processing'
                  ? 'border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400'
                  : 'border-destructive/40 bg-destructive/5 text-destructive'
              }`}
            >
              {t(`mercadoPago.return.${mpNotice}`)}
            </div>
          )}

          {/* ── Reservation deadline / expired without payment (block 3) ── */}
          {data.expiredUnpaid ? (
            <div role="status" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              {t('reservation.expired')}
            </div>
          ) : data.reservationExpiresAt ? (
            <p className="text-sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 70%, transparent)' }}>
              {t('reservation.until', {
                time: new Date(data.reservationExpiresAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }),
              })}
            </p>
          ) : null}

          {/* ── Pay (or pay again) with Mercado Pago ───────────── */}
          {data.canPayWithMercadoPago && (
            <MpPayCard orderId={data.orderId} subdomain={subdomain} balanceDue={data.balanceDue} currency={data.currency} />
          )}

          {/* ── Order summary ──────────────────────────────────── */}
          {isPolling ? (
            <StorefrontSkeleton className="h-48 w-full" />
          ) : (
            <OrderSummarySectionClient data={data} />
          )}

          {/* ── Digital products: download buttons (fase 6) ────── */}
          <OrderDownloadsSection downloads={data.downloads} />

          {/* ── Payment: instructions (UNPAID) or confirmation (PAID) ── */}
          {shouldShowPaymentInstructions && (
            <PaymentInstructionsCard paymentMethod={data.paymentMethod!} />
          )}
          {data.payments.length > 0 && (
            <PaymentConfirmationCard payments={data.payments} currency={data.currency} t={t} />
          )}

          {/* ── WhatsApp contact ───────────────────────────────── */}
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-green-500/40 bg-green-500/5 px-4 py-3 text-sm font-medium text-green-700 transition-colors hover:bg-green-500/10 dark:text-green-400"
            >
              <WhatsAppIcon className="h-4 w-4" />
              {t('contact.whatsapp')}
            </a>
          )}
        </div>

        {/* ── Status timeline ─────────────────────────────────── */}
        <StorefrontCard
          className="lg:sticky lg:top-20"
        >
          <StorefrontCardHeader className="pb-3">
            <StorefrontCardTitle className="text-base">
              {t('timeline.title')}
            </StorefrontCardTitle>
          </StorefrontCardHeader>
          <StorefrontCardContent>
            <OrderStatusTimeline events={data.events} fulfillmentType={data.fulfillmentType} />
          </StorefrontCardContent>
        </StorefrontCard>
      </div>
    </div>
  )
}

/**
 * Client-side wrapper for OrderSummarySection since it's a server component
 * but OrderTrackingClient is client-side with dynamic data.
 */
function OrderSummarySectionClient({ data }: { data: OrderTrackingData }) {
  const t = useTranslations('storefront.orderTracking.orderSummary')
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold" style={{ color: 'var(--sf-text)' }}>
          {t('title')} #{String(data.saleNumber).padStart(4, '0')}
        </h2>
        {(data.fulfillmentType === 'PICKUP' || data.fulfillmentType === 'DELIVERY') && (
          <span
            className="rounded-full px-2 py-0.5 text-xs"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--sf-primary) 12%, transparent)',
              color: 'var(--sf-primary)',
            }}
          >
            {data.fulfillmentType === 'PICKUP' ? t('pickup') : t('delivery')}
          </span>
        )}
      </div>
      <StorefrontText size="xs" muted className="text-sm">{data.branchName}</StorefrontText>

      <div className="space-y-1">
        {data.items.map((item, idx) => (
          <div key={idx} className="flex justify-between text-sm">
            <span style={STOREFRONT_MUTED_TEXT_STYLE}>
              {item.productName} × {item.quantity}
            </span>
            <span style={{ color: 'var(--sf-text)' }}>
              ${formatNumber(item.lineTotal, { minimumFractionDigits: 2 })}
            </span>
          </div>
        ))}
      </div>

      <div className="flex justify-between border-t pt-2 font-semibold" style={STOREFRONT_BORDER_STYLE}>
        <span style={{ color: 'var(--sf-text)' }}>{t('total')}</span>
        <span style={{ color: 'var(--sf-primary)' }}>
          {data.currency} ${formatNumber(data.total, { minimumFractionDigits: 2 })}
        </span>
      </div>
    </div>
  )
}

// ── PaymentConfirmationCard ───────────────────────────────────────────────────

type PaymentConfirmationCardProps = {
  payments: OrderTrackingData['payments']
  currency: string
  t: ReturnType<typeof useTranslations<'storefront.orderTracking'>>
}

function PaymentConfirmationCard({ payments, currency, t }: PaymentConfirmationCardProps) {
  return (
    <div className="rounded-lg border border-green-500/30 bg-green-500/5 p-4 space-y-2">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
        <p className="text-sm font-semibold text-green-700 dark:text-green-400">
          {t('payment.confirmed')}
        </p>
      </div>
      {payments.map((p, idx) => {
        const methodKey = `paymentMethodLabel.${p.method}` as Parameters<typeof t>[0]
        let methodLabel: string
        try { methodLabel = t(methodKey) } catch { methodLabel = p.method }
        // A custom "Otro" method shows its own name (sales-bajo-custom-method-surcharge.md)
        if (p.methodLabel) methodLabel = p.methodLabel

        return (
          <div key={idx} className="flex items-center justify-between text-sm">
            <span style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
              {methodLabel}
            </span>
            <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
              {currency} ${formatNumber(p.amount, { minimumFractionDigits: 2 })}
            </span>
          </div>
        )
      })}
    </div>
  )
}
